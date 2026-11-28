/**
 * CarbonQuest Green Activity Submission Screen
 * Milestone 3 - Complete Activity Submission Module
 */

import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { useActivities } from '@/hooks/useActivities';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Heading, Subheading, Text, Caption } from '@/components/common/Typography';
import { CategoryPicker } from '@/components/activity/CategoryPicker';
import { PhotoPicker } from '@/components/activity/PhotoPicker';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import { ActivityCategory } from '@/types/dashboard';
import { getApiBaseUrl, uploadEvidenceImageApi } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';

export default function SubmitActivityScreen() {
  const { theme } = useTheme();
  const { moderateScale, isTablet, contentMaxWidth } = useResponsive();
  const router = useRouter();
  const { addActivity } = useActivities();
  const { token } = useAuth();

  // Form State
  const [category, setCategory] = useState<ActivityCategory | ''>('');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [date, setDate] = useState<string>(() => {
    // Default to today's date in YYYY-MM-DD
    const now = new Date();
    return now.toISOString().split('T')[0];
  });
  const [location, setLocation] = useState<string>('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);

  // Validation & Submission State
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  // Quick date helper
  const setQuickDate = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    setDate(d.toISOString().split('T')[0]);
    if (errors.date) {
      setErrors((prev) => ({ ...prev, date: '' }));
    }
  };

  // Form Validation
  const validateForm = (): boolean => {
    const newErrors: { [key: string]: string } = {};

    if (!category) {
      newErrors.category = 'Please select an environmental activity category.';
    }

    if (!title.trim()) {
      newErrors.title = 'Activity title is compulsory.';
    } else if (title.trim().length < 4) {
      newErrors.title = 'Title must be at least 4 characters.';
    }

    if (!description.trim()) {
      newErrors.description = 'Detailed description is compulsory.';
    } else if (description.trim().length < 15) {
      newErrors.description = 'Please provide a more descriptive summary (min 15 chars).';
    }

    if (!date.trim()) {
      newErrors.date = 'Activity date is compulsory.';
    }

    if (!location.trim()) {
      newErrors.location = 'Activity location is compulsory.';
    }

    if (!photoUri) {
      newErrors.photoUri = 'At least one evidence photograph is compulsory.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Submit Handler
  const handleSubmit = async () => {
    if (isSubmitting) return; // Prevent duplicate submissions

    if (!validateForm()) {
      Alert.alert(
        'Incomplete Submission',
        'Please review the highlighted fields before submitting your green activity.'
      );
      return;
    }

    try {
      setIsSubmitting(true);

      // Upload image to Cloudinary via backend upload endpoint first
      let cloudinaryUrl: string | null = null;
      if (photoUri) {
        try {
          setIsUploadingImage(true);
          const activeToken = token || '';
          cloudinaryUrl = await uploadEvidenceImageApi(photoUri, activeToken);
        } catch (uploadErr: any) {
          setIsUploadingImage(false);
          console.error('[SubmitActivity] Image upload error:', uploadErr);
          Alert.alert(
            'Image Upload Notice',
            uploadErr?.message || 'Could not upload your evidence photo. Please try again.'
          );
          setIsSubmitting(false);
          return;
        } finally {
          setIsUploadingImage(false);
        }
      }

      // Save locally via context and AsyncStorage
      await addActivity({
        category: category as ActivityCategory,
        title,
        description,
        date,
        location,
        photoUri: cloudinaryUrl || photoUri!,
        evidenceBase64: null, // Never send base64 to backend
      });

      setIsSuccess(true);

      // Return to dashboard after brief confirmation delay
      setTimeout(() => {
        router.back();
      }, 1600);
    } catch (err) {
      console.error('[SubmitActivityScreen] Error saving activity:', err);
      const errMsg =
        err instanceof Error ? err.message : 'Could not save green activity.';
      Alert.alert(
        'Submission Notice',
        `${errMsg}\n\nPlease try again.`
      );
      setIsSubmitting(false);
    }
  };

  return (
    <ScreenContainer scrollable={true}>
      {/* Navigation Header */}
      <View style={styles.topHeaderRow}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back to dashboard"
          style={({ pressed }) => [
            styles.backButton,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Ionicons
            name="arrow-back"
            size={moderateScale(iconSizes.sm)}
            color={theme.textPrimary}
          />
        </Pressable>

        <View style={styles.headerTitleGroup}>
          <Heading level={2} style={styles.screenTitle}>
            Submit Green Activity
          </Heading>
          <Caption>Milestone 5 • Live PostgreSQL Database Submission</Caption>
        </View>

        <Badge label="Required: All" variant="neutral" />
      </View>

      {/* Success State Overlay */}
      {isSuccess ? (
        <Card variant="accent" style={styles.successCard}>
          <View
            style={[
              styles.successIconBadge,
              { backgroundColor: 'rgba(16, 185, 129, 0.2)' },
            ]}
          >
            <Ionicons
              name="checkmark-circle"
              size={moderateScale(56)}
              color={theme.primary}
            />
          </View>

          <Heading level={2} align="center" style={styles.successTitle}>
            Activity Submitted!
          </Heading>

          <Badge label="STATUS: PENDING VERIFICATION" variant="warning" style={styles.statusBadge} />

          <Text variant="secondary" align="center" style={styles.successDescription}>
            Your green activity has been recorded in the PostgreSQL database and cached locally.
            It is now queued for verification and visible in your Recent Activities.
          </Text>

          <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

          <Caption align="center">Returning to Home Dashboard...</Caption>
        </Card>
      ) : (
        /* The Complete Submission Form */
        <View style={styles.formWrapper}>
          {/* 1. Category Picker */}
          <CategoryPicker
            selectedCategory={category}
            onSelectCategory={(cat) => {
              setCategory(cat);
              if (errors.category) {
                setErrors((prev) => ({ ...prev, category: '' }));
              }
            }}
            error={errors.category}
          />

          {/* 2. Title Input */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text bold style={styles.fieldLabel}>
                2. ACTIVITY TITLE <Text style={{ color: theme.status.error }}>*</Text>
              </Text>
            </View>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: errors.title ? theme.status.error : theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="e.g. Planted 8 Mango Trees in Community Yard"
              placeholderTextColor={theme.textMuted}
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
              }}
              maxLength={80}
            />
            {errors.title ? (
              <Caption style={[styles.errorText, { color: theme.status.error }]}>
                {errors.title}
              </Caption>
            ) : (
              <Caption>Briefly summarize what ecological activity you completed.</Caption>
            )}
          </View>

          {/* 3. Detailed Description Input */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text bold style={styles.fieldLabel}>
                3. DETAILED DESCRIPTION <Text style={{ color: theme.status.error }}>*</Text>
              </Text>
            </View>
            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: errors.description ? theme.status.error : theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="Describe the actions you carried out, quantity of materials or trees, and any measurable impact generated..."
              placeholderTextColor={theme.textMuted}
              value={description}
              onChangeText={(text) => {
                setDescription(text);
                if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
              }}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              maxLength={400}
            />
            {errors.description ? (
              <Caption style={[styles.errorText, { color: theme.status.error }]}>
                {errors.description}
              </Caption>
            ) : (
              <Caption>Minimum 15 characters. Include clear specifics for auditing.</Caption>
            )}
          </View>

          {/* 4. Date Input with Quick Selectors */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text bold style={styles.fieldLabel}>
                4. ACTIVITY DATE <Text style={{ color: theme.status.error }}>*</Text>
              </Text>
              <View style={styles.quickDateRow}>
                <Pressable
                  onPress={() => setQuickDate(0)}
                  style={[
                    styles.quickDatePill,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Caption style={{ color: theme.primary, fontWeight: '700' }}>Today</Caption>
                </Pressable>
                <Pressable
                  onPress={() => setQuickDate(1)}
                  style={[
                    styles.quickDatePill,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Caption style={{ color: theme.textSecondary }}>Yesterday</Caption>
                </Pressable>
              </View>
            </View>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: errors.date ? theme.status.error : theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.textMuted}
              value={date}
              onChangeText={(text) => {
                setDate(text);
                if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
              }}
            />
            {errors.date ? (
              <Caption style={[styles.errorText, { color: theme.status.error }]}>
                {errors.date}
              </Caption>
            ) : null}
          </View>

          {/* 5. Location (Manual Entry) */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text bold style={styles.fieldLabel}>
                5. LOCATION (MANUAL ENTRY) <Text style={{ color: theme.status.error }}>*</Text>
              </Text>
            </View>
            <View style={styles.inputWithIcon}>
              <Ionicons
                name="location-outline"
                size={moderateScale(18)}
                color={theme.primary}
                style={styles.leadingIcon}
              />
              <TextInput
                style={[
                  styles.textInputWithIcon,
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: errors.location ? theme.status.error : theme.border,
                    color: theme.textPrimary,
                  },
                ]}
                placeholder="e.g. Cubbon Park Eco Sector, Bangalore"
                placeholderTextColor={theme.textMuted}
                value={location}
                onChangeText={(text) => {
                  setLocation(text);
                  if (errors.location) setErrors((prev) => ({ ...prev, location: '' }));
                }}
              />
            </View>
            {errors.location ? (
              <Caption style={[styles.errorText, { color: theme.status.error }]}>
                {errors.location}
              </Caption>
            ) : (
              <Caption>Enter city, park, district, or landmark where activity occurred.</Caption>
            )}
          </View>

          {/* 6. Photo Evidence Upload */}
          <PhotoPicker
            photoUri={photoUri}
            onPhotoSelected={(uri, base64) => {
              setPhotoUri(uri);
              setPhotoBase64(base64 || null);
              if (errors.photoUri) {
                setErrors((prev) => ({ ...prev, photoUri: '' }));
              }
            }}
            error={errors.photoUri}
          />

          {/* Submission Notice & Action */}
          <Card style={styles.noticeCard}>
            <View style={styles.noticeRow}>
              <Ionicons
                name="shield-checkmark-outline"
                size={moderateScale(20)}
                color={theme.primary}
              />
              <View style={styles.noticeTextCol}>
                <Text bold style={{ fontSize: 13 }}>
                  Direct Backend Database Storage
                </Text>
                <Caption>
                  Submits directly to PostgreSQL at {getApiBaseUrl()}. Activities are safely recorded with PENDING verification status.
                </Caption>
              </View>
            </View>
          </Card>

          {/* Submit Button */}
          <Button
            label={
              isUploadingImage
                ? 'Uploading image...'
                : isSubmitting && !isUploadingImage
                ? 'Saving activity...'
                : 'Submit Activity for Verification'
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={isSubmitting}
            disabled={isSubmitting}
            onPress={handleSubmit}
            icon={
              !isSubmitting ? (
                <Ionicons
                  name="cloud-upload"
                  size={moderateScale(20)}
                  color={theme.textInverse}
                />
              ) : undefined
            }
            style={styles.submitButton}
          />

          {/* Cancel Button */}
          <Button
            label="Cancel and Return to Dashboard"
            variant="ghost"
            size="md"
            fullWidth
            disabled={isSubmitting}
            onPress={() => router.back()}
            style={styles.cancelButton}
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    marginBottom: spacing.base,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleGroup: {
    flex: 1,
    marginLeft: spacing.sm,
    marginRight: spacing.sm,
  },
  screenTitle: {
    marginVertical: 0,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  formWrapper: {
    paddingBottom: spacing.xxl,
  },
  fieldGroup: {
    marginBottom: spacing.base,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  fieldLabel: {
    fontSize: 12,
    letterSpacing: 0.5,
  },
  quickDateRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  quickDatePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  textInput: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 14,
    marginBottom: 4,
  },
  textArea: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 14,
    minHeight: 96,
    marginBottom: 4,
  },
  inputWithIcon: {
    position: 'relative',
    justifyContent: 'center',
    marginBottom: 4,
  },
  leadingIcon: {
    position: 'absolute',
    left: spacing.md,
    zIndex: 1,
  },
  textInputWithIcon: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingLeft: spacing.xxl,
    paddingRight: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 14,
  },
  errorText: {
    marginTop: 2,
    fontSize: 12,
  },
  noticeCard: {
    marginBottom: spacing.base,
    padding: spacing.md,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  noticeTextCol: {
    flex: 1,
  },
  submitButton: {
    marginBottom: spacing.sm,
  },
  cancelButton: {
    marginBottom: spacing.xl,
  },
  // Success Card
  successCard: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    marginVertical: spacing.xl,
  },
  successIconBadge: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  successTitle: {
    marginBottom: spacing.xs,
  },
  statusBadge: {
    marginVertical: spacing.sm,
  },
  successDescription: {
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
    marginVertical: spacing.md,
  },
});
