import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { doc, setDoc } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { db } from '../config/firebaseConfig';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const UserRegistrationScreen = ({ user, onRegistrationComplete }) => {
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const generateUserId = () => {
    return 'TUR-' + Date.now().toString().slice(-8);
  };

  const formatPhoneNumber = (text) => {
    // Remove all non-numeric characters except +
    const cleaned = text.replace(/[^\d+]/g, '');
    return cleaned;
  };

  const validateForm = () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter your name');
      return false;
    }

    if (name.trim().length < 2) {
      Alert.alert('Error', 'Name must be at least 2 characters long');
      return false;
    }

    if (!phoneNumber.trim()) {
      Alert.alert('Error', 'Please enter your phone number');
      return false;
    }

    if (phoneNumber.trim().length < 10) {
      Alert.alert('Error', 'Please enter a valid phone number');
      return false;
    }

    return true;
  };

  const saveUserData = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      const trimmedName = name.trim();
      const trimmedPhone = phoneNumber.trim();
      const userId = generateUserId();
      
      // Update Firebase Auth profile
      await updateProfile(user, {
        displayName: trimmedName
      });

      // Save user data to Firestore
      const userData = {
        uid: user.uid,
        name: trimmedName,
        email: user.email,
        phoneNumber: trimmedPhone,
        userId: userId,
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
        analysisCount: 0,
        emailVerified: user.emailVerified,
        joinedDate: new Date().toLocaleDateString()
      };

      await setDoc(doc(db, 'users', user.uid), userData);

      // Save to local storage for quick access - MATCH FIRESTORE STRUCTURE
      const localUserData = {
        uid: user.uid,
        name: trimmedName,  // Changed from userName to name
        email: user.email,
        phoneNumber: trimmedPhone,
        userId: userId,
        createdAt: userData.createdAt,
        lastLogin: userData.lastLogin,
        analysisCount: 0,
        emailVerified: user.emailVerified,
        joinedDate: userData.joinedDate
      };

      await AsyncStorage.setItem('userData', JSON.stringify(localUserData));

      // Also save authenticated user info
      await AsyncStorage.setItem('authenticatedUser', JSON.stringify({
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified
      }));

      console.log('User data saved to AsyncStorage:', localUserData);

      Alert.alert(
        'Success', 
        'Profile created successfully!',
        [{ text: 'Continue', onPress: () => onRegistrationComplete(userData) }]
      );

    } catch (error) {
      console.error('Registration error:', error);
      
      let errorMessage = 'Failed to save user data. Please try again.';
      
      switch (error.code) {
        case 'permission-denied':
          errorMessage = 'Permission denied. Please check your internet connection.';
          break;
        case 'unavailable':
          errorMessage = 'Service temporarily unavailable. Please try again later.';
          break;
        case 'cancelled':
          errorMessage = 'Operation was cancelled. Please try again.';
          break;
        case 'deadline-exceeded':
          errorMessage = 'Request timeout. Please check your connection and try again.';
          break;
        default:
          errorMessage = error.message || 'Failed to save user data. Please try again.';
      }
      
      Alert.alert('Registration Failed', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePhoneNumberChange = (text) => {
    const formatted = formatPhoneNumber(text);
    setPhoneNumber(formatted);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <MaterialIcons name="person-add" size={32} color="#374151" />
            </View>
            <Text style={styles.title}>Complete Your Profile</Text>
            <Text style={styles.subtitle}>
              Please provide some additional information to get started
            </Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Enter your full name"
              placeholderTextColor="#9CA3AF"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              autoFocus
              maxLength={50}
              editable={!isLoading}
            />

            <Text style={styles.label}>Phone Number *</Text>
            <TextInput
              style={styles.input}
              value={phoneNumber}
              onChangeText={handlePhoneNumberChange}
              placeholder="+1234567890"
              placeholderTextColor="#9CA3AF"
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              maxLength={15}
              editable={!isLoading}
            />

            <View style={styles.instructionContainer}>
              <MaterialIcons name="info-outline" size={16} color="#6B7280" />
              <Text style={styles.instructionText}>
                Include country code (e.g., +1 for US)
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.button, 
                (isLoading || !name.trim() || !phoneNumber.trim()) && styles.buttonDisabled
              ]}
              onPress={saveUserData}
              disabled={isLoading || !name.trim() || !phoneNumber.trim()}
              activeOpacity={0.9}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <MaterialIcons name="check-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.buttonText}>Complete Setup</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.emailInfo}>
            <MaterialIcons name="verified" size={20} color="#059669" />
            <View style={styles.emailDetails}>
              <Text style={styles.emailLabel}>Verified Email:</Text>
              <Text style={styles.emailAddress}>{user?.email}</Text>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  keyboardView: { flex: 1 },
  content: { flex: 1, padding: 24, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 48 },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24
  },
  title: { fontSize: 28, fontWeight: '700', color: '#111827', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#6B7280', textAlign: 'center', lineHeight: 24 },
  form: { width: '100%', marginBottom: 32 },
  label: { fontSize: 16, fontWeight: '600', color: '#374151', marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    color: '#111827',
    backgroundColor: '#FFFFFF',
    marginBottom: 16
  },
  instructionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 24,
  },
  instructionText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 6,
    flex: 1,
  },
  button: {
    backgroundColor: '#374151',
    paddingVertical: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center'
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', marginLeft: 8 },
  emailInfo: {
    backgroundColor: '#F0FDF4',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  emailDetails: { marginLeft: 12, flex: 1 },
  emailLabel: { fontSize: 14, color: '#065F46', marginBottom: 2, fontWeight: '500' },
  emailAddress: { fontSize: 16, fontWeight: '600', color: '#059669' }
});

export default UserRegistrationScreen;