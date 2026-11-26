import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import QRCode from 'qrcode';
import { theme } from '@/lib/theme';

export interface QrCodeViewProps {
  value: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
  accessibilityLabel?: string;
}

export function QrCodeView({
  value,
  size = 200,
  color = theme.colors.ink,
  backgroundColor = theme.colors.white,
  accessibilityLabel,
}: QrCodeViewProps) {
  const matrix = useMemo(() => {
    const safeValue = value.trim().length > 0 ? value : 'antriyuk://';
    const qr = QRCode.create(safeValue, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const rows: boolean[][] = [];

    for (let r = 0; r < count; r += 1) {
      const cols: boolean[] = [];
      for (let c = 0; c < count; c += 1) {
        cols.push(Boolean(qr.modules.get(r, c)));
      }
      rows.push(cols);
    }

    return rows;
  }, [value]);

  const moduleCount = matrix.length;
  const quietZone = 10;
  const cellSize = Math.max(
    2,
    Math.floor((size - quietZone * 2) / Math.max(1, moduleCount))
  );
  const innerSize = cellSize * moduleCount;
  const boxSize = innerSize + quietZone * 2;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? 'Kode QR antrean usaha'}
      style={[
        styles.wrapper,
        {
          width: boxSize,
          height: boxSize,
          padding: quietZone,
          backgroundColor,
        },
      ]}
    >
      <View style={{ width: innerSize, height: innerSize }}>
        {matrix.map((row, rIdx) => (
          <View key={rIdx} style={[styles.row, { height: cellSize }]}>
            {row.map((isDark, cIdx) => (
              <View
                key={cIdx}
                style={{
                  width: cellSize,
                  height: cellSize,
                  backgroundColor: isDark ? color : backgroundColor,
                }}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: theme.radii.tile,
    borderWidth: 1,
    borderColor: theme.colors.borderSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
  },
});
