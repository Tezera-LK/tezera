import { loadDatabaseUrl } from './parameter-store';

describe('loadDatabaseUrl', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  // A stand-in for the AWS client, so the test never calls AWS.
  const clientReturning = (value?: string) => ({
    send: async () => ({ Parameter: { Value: value } }),
  });

  it('keeps DATABASE_URL when no parameter name is set', async () => {
    delete process.env.DATABASE_URL_PARAMETER;
    process.env.DATABASE_URL = 'local';
    await loadDatabaseUrl(clientReturning('hosted') as never);
    expect(process.env.DATABASE_URL).toBe('local');
  });

  it('reads DATABASE_URL from the parameter', async () => {
    process.env.DATABASE_URL_PARAMETER = '/tezera/dev/database-url';
    await loadDatabaseUrl(clientReturning('hosted') as never);
    expect(process.env.DATABASE_URL).toBe('hosted');
  });

  it('fails when the parameter is empty', async () => {
    process.env.DATABASE_URL_PARAMETER = '/tezera/dev/database-url';
    await expect(loadDatabaseUrl(clientReturning() as never)).rejects.toThrow('has no value');
  });
});
