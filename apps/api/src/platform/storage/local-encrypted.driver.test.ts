import { LocalEncryptedDriver } from './local-encrypted.driver';
import { detectMimeFromMagicBytes } from './mime-sniffer';

describe('LocalEncryptedDriver & MIME sniffer', () => {
  it('encrypts and decrypts a buffer round-trip and detects tampering', () => {
    const driver = new LocalEncryptedDriver(undefined, 'test_master_key_32_bytes_secret!!');
    const plain = Buffer.from('%PDF-1.4\nHello confidential employee document\n%%EOF');

    const env = driver.encryptBuffer(plain);
    expect(env.ciphertext.equals(plain)).toBe(false);

    const decrypted = driver.decryptBuffer(env.ciphertext, {
      wrappedKey: env.wrappedKey,
      iv: env.iv,
      authTag: env.authTag,
    });
    expect(decrypted.equals(plain)).toBe(true);

    // Tamper ciphertext
    const tampered = Buffer.from(env.ciphertext);
    tampered[0] ^= 0xff;
    expect(() =>
      driver.decryptBuffer(tampered, {
        wrappedKey: env.wrappedKey,
        iv: env.iv,
        authTag: env.authTag,
      }),
    ).toThrow();

    // Wrong master key
    const otherDriver = new LocalEncryptedDriver(undefined, 'different_master_key_value_123456');
    expect(() =>
      otherDriver.decryptBuffer(env.ciphertext, {
        wrappedKey: env.wrappedKey,
        iv: env.iv,
        authTag: env.authTag,
      }),
    ).toThrow();
  });

  it('detects MIME from magic bytes and rejects spoofed executables', () => {
    expect(detectMimeFromMagicBytes(Buffer.from('%PDF-1.7 test'), 'offer.pdf')).toBe(
      'application/pdf',
    );
    expect(
      detectMimeFromMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'id.png'),
    ).toBe('image/png');
    expect(detectMimeFromMagicBytes(Buffer.from('MZ\x90\x00'), 'malware.pdf')).toBeNull();
  });
});
