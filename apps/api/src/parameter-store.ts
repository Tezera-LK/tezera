import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';

// On AWS, the database address is a secret in Parameter Store, and the Lambda gets only the
// name of the parameter (DATABASE_URL_PARAMETER). Call this before the Nest app is made,
// because Prisma reads DATABASE_URL when its client starts.
// On your computer DATABASE_URL_PARAMETER is not set, so this does nothing and .env is used.
export async function loadDatabaseUrl(client?: Pick<SSMClient, 'send'>) {
  const name = process.env.DATABASE_URL_PARAMETER;
  if (!name) return;

  const ssm = client ?? new SSMClient({});
  const out = await ssm.send(new GetParameterCommand({ Name: name, WithDecryption: true }));
  const value = out.Parameter?.Value;
  if (!value) throw new Error(`Parameter ${name} has no value`);
  process.env.DATABASE_URL = value;
}
