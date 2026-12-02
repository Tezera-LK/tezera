import { BadRequestException, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ApiException, toApiError } from './error.filter';

describe('toApiError', () => {
  it('keeps the code and message of an ApiException', () => {
    expect(toApiError(new ApiException(403, 'NOT_OWNER', 'Not yours.'))).toEqual({
      statusCode: 403,
      code: 'NOT_OWNER',
      message: 'Not yours.',
    });
  });

  it('uses a guard message such as ROLE_NOT_ALLOWED as the code', () => {
    expect(toApiError(new ForbiddenException('ROLE_NOT_ALLOWED'))).toEqual({
      statusCode: 403,
      code: 'ROLE_NOT_ALLOWED',
      message: 'ROLE_NOT_ALLOWED',
    });
  });

  it('gives a status code when there is no code', () => {
    expect(toApiError(new UnauthorizedException())).toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });
    expect(toApiError(new NotFoundException('No such event.'))).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'No such event.',
    });
  });

  it('joins validation messages', () => {
    expect(toApiError(new BadRequestException(['title should not be empty', 'district must be a string']))).toEqual({
      statusCode: 400,
      code: 'VALIDATION_FAILED',
      message: 'title should not be empty; district must be a string',
    });
  });

  it('maps known Prisma errors', () => {
    const error = new Prisma.PrismaClientKnownRequestError('x', { code: 'P2025', clientVersion: 'test' });
    expect(toApiError(error)).toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });

  it('hides the cause of anything else', () => {
    expect(toApiError(new Error('password=secret'))).toEqual({
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong.',
    });
  });
});
