import QRCode from 'qrcode';
import { PixKeyType } from '../types';

function stripAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s.\-]/g, '')
    .trim();
}

export function normalizePixKey(key: string, keyType: PixKeyType): string {
  const trimmed = key.trim();
  if (!trimmed) return '';

  if (keyType === 'cpf' || keyType === 'cnpj') {
    return trimmed.replace(/\D/g, '');
  }
  if (keyType === 'phone') {
    const digits = trimmed.replace(/\D/g, '');
    if (!digits) return '';
    return digits.startsWith('55') ? `+${digits}` : `+55${digits}`;
  }
  return trimmed;
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface PixBrCodeInput {
  pixKey: string;
  keyType: PixKeyType;
  merchantName: string;
  merchantCity: string;
  amount: number;
  txId: string;
}

/**
 * Gera payload BR Code padrão EMVCo / Banco Central do Brasil para PIX Copia e Cola e QR Code.
 */
export function buildPixBrCode(input: PixBrCodeInput): string {
  const normalizedKey = normalizePixKey(input.pixKey, input.keyType);
  if (!normalizedKey) return '';

  const name = (stripAccents(input.merchantName) || 'PARAGUAI ATE VOCE').slice(0, 25).toUpperCase();
  const city = (stripAccents(input.merchantCity) || 'BRASIL').slice(0, 15).toUpperCase();
  const txId = (input.txId.replace(/[^a-zA-Z0-9]/g, '') || 'PAV001').slice(0, 25);

  const gui = tlv('00', 'BR.GOV.BCB.PIX');
  const keyField = tlv('01', normalizedKey);
  const merchantAccountInfo = tlv('26', `${gui}${keyField}`);

  const amountStr = input.amount > 0 ? input.amount.toFixed(2) : '';
  const additionalData = tlv('62', tlv('05', txId));

  const withoutCrc = [
    tlv('00', '01'),
    merchantAccountInfo,
    tlv('52', '0000'),
    tlv('53', '986'),
    amountStr ? tlv('54', amountStr) : '',
    tlv('58', 'BR'),
    tlv('59', name),
    tlv('60', city),
    additionalData,
    '6304',
  ].join('');

  const crc = crc16Ccitt(withoutCrc);
  return `${withoutCrc}${crc}`;
}

export async function generatePixQrDataUrl(brCode: string): Promise<string> {
  if (!brCode) return '';
  return QRCode.toDataURL(brCode, {
    width: 260,
    margin: 2,
    color: {
      dark: '#0B1D3A',
      light: '#FFFFFF',
    },
  });
}
