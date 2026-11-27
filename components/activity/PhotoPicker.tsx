/**
 * CarbonQuest PhotoPicker Component
 * Handles camera capture, gallery selection, permissions handling,
 * image preview, replace, and remove operations via Expo Image Picker.
 */

import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Image,
  Pressable,
  Alert,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { Text, Caption } from '@/components/common/Typography';
import { Badge } from '@/components/common/Badge';
import { spacing, radius, iconSizes } from '@/constants/spacing';

export interface PhotoPickerProps {
  photoUri: string | null;
  onPhotoSelected: (uri: string | null, base64?: string | null) => void;
  error?: string;
}

export const PhotoPicker: React.FC<PhotoPickerProps> = ({
  photoUri,
  onPhotoSelected,
  error,
}) => {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Take photo using device camera
  const handleTakePhoto = async () => {
    try {
      setIsProcessing(true);
      const permission = await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Camera Permission Required',
          'CarbonQuest requires camera access to take photo evidence of your environmental activity. Please grant permission in your device settings.',
          [{ text: 'OK' }]
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        onPhotoSelected(result.assets[0].uri, result.assets[0].base64);
      }
    } catch (err) {
      console.error('[PhotoPicker] Error capturing photo:', err);
      Alert.alert('Camera Error', 'Unable to capture photograph. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Choose photo from media gallery
  const handleChooseFromGallery = async () => {
    try {
      setIsProcessing(true);
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Gallery Permission Required',
          'CarbonQuest requires photo library access to upload evidence. Please enable permission in your device settings.',
          [{ text: 'OK' }]
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        onPhotoSelected(result.assets[0].uri, result.assets[0].base64);
      }
    } catch (err) {
      console.error('[PhotoPicker] Error selecting photo:', err);
      Alert.alert('Gallery Error', 'Unable to select photograph from gallery.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Replace photo options
  const handleReplacePhoto = () => {
    Alert.alert(
      'Replace Photo Evidence',
      'Choose how you would like to provide new evidence:',
      [
        { text: 'Take New Photo', onPress: handleTakePhoto },
        { text: 'Choose From Gallery', onPress: handleChooseFromGallery },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  // Remove photo
  const handleRemovePhoto = () => {
    onPhotoSelected(null, null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text bold style={styles.sectionLabel}>
          6. PHOTO EVIDENCE <Text style={{ color: theme.status.error }}>*</Text>
        </Text>
        <Caption>Proof of green impact</Caption>
      </View>

      {isProcessing ? (
        <View
          style={[
            styles.loadingBox,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <ActivityIndicator size="small" color={theme.primary} />
          <Caption style={{ marginTop: spacing.xs }}>Accessing media...</Caption>
        </View>
      ) : photoUri ? (
        // Preview State
        <View
          style={[
            styles.previewContainer,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.primary },
          ]}
        >
          <Image
            source={{ uri: photoUri }}
            style={styles.previewImage}
            resizeMode="cover"
          />

          <View style={styles.previewOverlay}>
            <View style={styles.previewBadgeRow}>
              <Badge label="Photo Attached" variant="success" />
            </View>

            <View style={styles.previewActions}>
              <Pressable
                onPress={handleReplacePhoto}
                accessibilityRole="button"
                accessibilityLabel="Replace photo"
                style={({ pressed }) => [
                  styles.previewActionButton,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="sync-outline"
                  size={moderateScale(16)}
                  color={theme.primary}
                />
                <Text style={[styles.previewActionText, { color: theme.textPrimary }]}>
                  Replace
                </Text>
              </Pressable>

              <Pressable
                onPress={handleRemovePhoto}
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                style={({ pressed }) => [
                  styles.previewActionButton,
                  {
                    backgroundColor: 'rgba(239, 68, 68, 0.15)',
                    borderColor: 'rgba(239, 68, 68, 0.35)',
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="trash-outline"
                  size={moderateScale(16)}
                  color={theme.status.error}
                />
                <Text style={[styles.previewActionText, { color: theme.status.error }]}>
                  Remove
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        // Empty State: Choice Buttons
        <View
          style={[
            styles.emptyContainer,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: error ? theme.status.error : theme.border,
            },
          ]}
        >
          <View
            style={[
              styles.cameraIconCircle,
              { backgroundColor: 'rgba(16, 185, 129, 0.12)' },
            ]}
          >
            <Ionicons
              name="camera-outline"
              size={moderateScale(28)}
              color={theme.primary}
            />
          </View>

          <Text bold style={styles.emptyTitle}>
            Upload Activity Photograph
          </Text>
          <Caption style={styles.emptySubtitle}>
            Clear photographic evidence is required for ecological verification.
          </Caption>

          <View style={styles.actionsRow}>
            {/* Take Photo Button */}
            <Pressable
              onPress={handleTakePhoto}
              accessibilityRole="button"
              accessibilityLabel="Capture photo with camera"
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: theme.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Ionicons
                name="camera"
                size={moderateScale(18)}
                color={theme.textInverse}
              />
              <Text bold style={[styles.actionBtnText, { color: theme.textInverse }]}>
                Take Photo
              </Text>
            </Pressable>

            {/* Choose from Gallery Button */}
            <Pressable
              onPress={handleChooseFromGallery}
              accessibilityRole="button"
              accessibilityLabel="Choose photo from gallery"
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: theme.surface,
                  borderWidth: 1,
                  borderColor: theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Ionicons
                name="images-outline"
                size={moderateScale(18)}
                color={theme.textPrimary}
              />
              <Text bold style={[styles.actionBtnText, { color: theme.textPrimary }]}>
                Gallery
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={moderateScale(14)} color={theme.status.error} />
          <Caption style={[styles.errorText, { color: theme.status.error }]}>
            {error}
          </Caption>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.base,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: spacing.xs + 2,
  },
  sectionLabel: {
    fontSize: 12,
    letterSpacing: 0.5,
  },
  loadingBox: {
    padding: spacing.xl,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    padding: spacing.base,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraIconCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs + 2,
  },
  emptyTitle: {
    fontSize: 14,
    marginBottom: 2,
  },
  emptySubtitle: {
    fontSize: 11,
    textAlign: 'center',
    marginBottom: spacing.md,
    maxWidth: 280,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  actionBtnText: {
    fontSize: 13,
  },
  previewContainer: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: 200,
  },
  previewOverlay: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.sm,
  },
  previewBadgeRow: {
    flex: 1,
  },
  previewActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  previewActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    gap: 4,
  },
  previewActionText: {
    fontSize: 11,
    fontWeight: '600',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xs,
  },
  errorText: {
    fontSize: 12,
  },
});

export default PhotoPicker;
