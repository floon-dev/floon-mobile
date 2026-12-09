// Reads the QR code floon shows. Where the system has a scanner of its own
// (Google's code scanner on Android, VisionKit on iOS 16+), that one: the
// app needs no camera permission for it. Elsewhere, the camera in the
// screen. Either way, a pasted link works too.

import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef } from 'react';
import { Platform, Text, View } from 'react-native';

import { Button } from '@/ui/kit/button';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type } from '@/ui/kit/theme';

interface Props {
  /** Called with the text of every QR code read; repeats are left out. */
  onCode(text: string): void;
}

const systemScanner = Platform.OS !== 'web' && CameraView.isModernBarcodeScannerAvailable;

export function CodeScanner({ onCode }: Props) {
  return systemScanner ? <SystemScanner onCode={onCode} /> : <InScreenScanner onCode={onCode} />;
}

function SystemScanner({ onCode }: Props) {
  useEffect(() => {
    const subscription = CameraView.onModernBarcodeScanned(({ data }) => {
      // iOS keeps its scanner open; Android closes it by itself.
      if (Platform.OS === 'ios') void CameraView.dismissScanner();
      onCode(data);
    });
    return () => subscription.remove();
  }, [onCode]);
  // Closing the scanner rejects; the screen stays, to scan again or paste.
  const scan = () => void CameraView.launchScanner({ barcodeTypes: ['qr'] }).catch(() => {});
  // Open it at once: that is why the user came.
  useEffect(scan, []);
  return <Button kind="primary" title="Scan the code" onPress={scan} />;
}

function InScreenScanner({ onCode }: Props) {
  const styles = useStyles();
  const [permission, requestPermission] = useCameraPermissions();
  const last = useRef('');
  if (!permission) return <View style={styles.frame} />;
  if (!permission.granted) {
    return (
      <View style={[styles.frame, styles.ask]}>
        <Text style={styles.askText}>The camera reads the code floon shows. Nothing else is seen or kept.</Text>
        {permission.canAskAgain ? (
          <Button kind="primary" title="Use the camera" onPress={() => void requestPermission()} />
        ) : (
          <Text style={styles.askText}>
            Allow the camera for floon in the system settings, or paste the link below.
          </Text>
        )}
      </View>
    );
  }
  return (
    <View style={styles.frame}>
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (data === last.current) return;
          last.current = data;
          onCode(data);
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  frame: {
    width: '100%',
    aspectRatio: 1,
    maxWidth: 360,
    alignSelf: 'center',
    borderRadius: radius.l,
    overflow: 'hidden',
    backgroundColor: theme.code.background,
  },
  camera: { flex: 1 },
  ask: { justifyContent: 'center', padding: space.xl, gap: space.l },
  askText: { ...type.callout, color: theme.code.text, textAlign: 'center' },
}));
