import * as path from 'node:path';
import { CfnOutput, Duration, RemovalPolicy, Stack, StackProps, Tags } from 'aws-cdk-lib';
import { HttpApi } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';

interface ApiStackProps extends StackProps {
  stage: 'dev' | 'main';
  webOrigin: string;
}

// The Cognito user pool that each stage's site signs users in with. The API accepts tokens from
// this pool only. These IDs are public (the browser receives them too), so they are not secrets.
// Source: amplify_outputs.json of the Amplify branch. Update them if Amplify makes a new pool.
// main has no entry yet.
const cognitoByStage: Partial<Record<ApiStackProps['stage'], Record<string, string>>> = {
  dev: {
    COGNITO_USER_POOL_ID: 'ap-south-1_GNkfUHG6V',
    COGNITO_CLIENT_ID: '49f7kr503kgc285duuglvs7r5s',
  },
};

export class ApiStack extends Stack {
  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);
    Tags.of(this).add('project', 'tezera');
    Tags.of(this).add('stage', props.stage);

    // The database address (a SecureString made by hand, never in git).
    const databaseUrlParameter = `/tezera/${props.stage}/database-url`;

    const fn = new NodejsFunction(this, 'ApiFunction', {
      // Bundles the output of `nest build`, not the .ts source: esbuild can't emit
      // the decorator metadata Nest's dependency injection needs, but tsc already has.
      entry: path.join(__dirname, '../../apps/api/dist/lambda.js'),
      handler: 'handler',
      depsLockFilePath: path.join(__dirname, '../../pnpm-lock.yaml'),
      runtime: Runtime.NODEJS_24_X,
      architecture: Architecture.ARM_64,
      memorySize: 512,
      // A sleeping Neon database can take more than 10 s to answer. API Gateway stops at 30 s.
      timeout: Duration.seconds(29),
      environment: {
        WEB_ORIGIN: props.webOrigin,
        NODE_OPTIONS: '--enable-source-maps',
        ...cognitoByStage[props.stage],
        // The name only. The Lambda reads the value when it starts (src/parameter-store.ts).
        DATABASE_URL_PARAMETER: databaseUrlParameter,
      },
      logGroup: new LogGroup(this, 'ApiLogs', {
        retention: RetentionDays.TWO_WEEKS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      bundling: {
        minify: true,
        keepNames: true, // keeps class names readable in Nest's logs and errors
        sourceMap: true,
        target: 'node24',
        // Nest loads these only if installed. We don't use them, so leave them out of the bundle.
        externalModules: [
          '@aws-sdk/*',
          '@nestjs/microservices',
          '@nestjs/microservices/microservices-module',
          '@nestjs/websockets',
          '@nestjs/websockets/socket-module',
        ],
        commandHooks: {
          beforeBundling: () => [],
          beforeInstall: () => [],
          afterBundling: (inputDir: string, outputDir: string) => [
            `node "${inputDir}/infra/scripts/copy-prisma.js" "${inputDir}" "${outputDir}"`,
          ],
        },
      },
    });

    // Lets the Lambda read its own stage's database address, and no other parameter.
    fn.addToRolePolicy(
      new PolicyStatement({
        actions: ['ssm:GetParameter'],
        resources: [
          this.formatArn({
            service: 'ssm',
            resource: 'parameter',
            resourceName: databaseUrlParameter.slice(1),
          }),
        ],
      }),
    );

    const api = new HttpApi(this, 'HttpApi', {
      apiName: `tezera-api-${props.stage}`,
      defaultIntegration: new HttpLambdaIntegration('ApiIntegration', fn),
      createDefaultStage: false,
    });
    // Throttling caps how many requests (and so how much cost) a runaway client can cause.
    api.addStage('DefaultStage', {
      stageName: '$default',
      autoDeploy: true,
      throttle: { rateLimit: 20, burstLimit: 40 },
    });

    new CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint });
  }
}
