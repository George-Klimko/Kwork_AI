/**
 * Encryption Service Implementation
 * 
 * Использует AES шифрование для защиты чувствительных данных
 * Следует принципу Single Responsibility
 */

import CryptoJS from "crypto-js";
import type { IEncryptionService } from "../../domain/service-interfaces.js";

export class EncryptionService implements IEncryptionService {
  private readonly key: string;

  constructor(encryptionKey: string) {
    if (encryptionKey.length < 32) {
      throw new Error("Encryption key must be at least 32 characters");
    }
    this.key = encryptionKey;
  }

  /**
   * Шифрование текста
   */
  encrypt(plainText: string): string {
    try {
      const encrypted = CryptoJS.AES.encrypt(plainText, this.key).toString();
      return encrypted;
    } catch (error) {
      throw new Error(`Encryption failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }

  /**
   * Расшифровка текста
   */
  decrypt(cipherText: string): string {
    try {
      const bytes = CryptoJS.AES.decrypt(cipherText, this.key);
      const decrypted = bytes.toString(CryptoJS.enc.Utf8);
      
      if (!decrypted) {
        throw new Error("Decryption resulted in empty string");
      }
      
      return decrypted;
    } catch (error) {
      throw new Error(`Decryption failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }
}
