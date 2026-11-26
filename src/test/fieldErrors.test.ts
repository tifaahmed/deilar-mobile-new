import { describe, it, expect } from 'vitest';
import { ApiError } from '../api/http';
import { fieldErrorsOf } from '../utils/fieldErrors';

describe('fieldErrorsOf', () => {
  it('names each bad field and explains why', () => {
    const err = new ApiError('Validation error', 422, undefined, { errors: { national_id: ['The national id has already been taken.'], id_front: ['The id front must be an image.'] } });
    const r = fieldErrorsOf(err, true)!;
    expect(Object.keys(r.fields)).toEqual(['national_id', 'id_front']);
    expect(r.fields.national_id).toContain('متسجل');
    expect(r.summary).toContain('الرقم القومي');
    expect(r.summary).toContain('وش البطاقة');
  });
  it('returns null when no field errors', () => {
    expect(fieldErrorsOf(new ApiError('x', 500), true)).toBeNull();
  });
});
