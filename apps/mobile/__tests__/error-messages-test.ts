import { errorCode, messageForError } from '@/utils/errorMessages';

describe('messageForError', () => {
  it('maps callable details codes to friendly copy', () => {
    const error = { code: 'functions/not-found', details: { code: 'PLAYER_NOT_FOUND' } };
    expect(messageForError(error)).toMatch(/could not find that name/i);
    expect(errorCode(error)).toBe('PLAYER_NOT_FOUND');
  });

  it('maps Firebase Auth codes', () => {
    expect(messageForError({ code: 'auth/invalid-credential' })).toMatch(/do not match/);
  });

  it('never surfaces raw server messages', () => {
    const message = messageForError({ code: 'functions/internal', message: 'stack trace here' });
    expect(message).not.toContain('stack trace');
    expect(errorCode({ code: 'functions/internal' })).toBeNull();
  });

  it('handles non-objects', () => {
    expect(messageForError('boom')).toMatch(/something went wrong/i);
  });
});
