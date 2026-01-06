import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { signOut } from 'firebase/auth';
import { auth } from '../config/firebaseConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

const ProfileScreen = () => {
  const navigation = useNavigation();
  const [userData, setUserData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const storedUserData = await AsyncStorage.getItem('userData');
      console.log('Raw stored user data:', storedUserData);
      
      if (storedUserData) {
        const parsedData = JSON.parse(storedUserData);
        console.log('Parsed user data:', parsedData);
        
        // Map the data to match what we need, with fallbacks
        const mappedData = {
          name: parsedData.userName || parsedData.name || auth.currentUser?.displayName,
          email: parsedData.email || auth.currentUser?.email,
          userId: parsedData.userId,
          phoneNumber: parsedData.phoneNumber,
          emailVerified: parsedData.emailVerified || auth.currentUser?.emailVerified
        };
        
        console.log('Mapped user data:', mappedData);
        setUserData(mappedData);
      } else {
        // Fallback to current user if no AsyncStorage data
        if (auth.currentUser) {
          const fallbackData = {
            name: auth.currentUser.displayName || 'User',
            email: auth.currentUser.email,
            userId: 'TUR-' + auth.currentUser.uid.slice(-8),
            emailVerified: auth.currentUser.emailVerified
          };
          console.log('Using fallback data:', fallbackData);
          setUserData(fallbackData);
        }
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: performSignOut,
        },
      ]
    );
  };

  const performSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut(auth);
      // Clear AsyncStorage
      await AsyncStorage.multiRemove(['userData', 'authenticatedUser']);
      console.log('User signed out successfully');
    } catch (error) {
      console.error('Sign out error:', error);
      Alert.alert('Error', 'Failed to sign out. Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleViewReports = () => {
    navigation.navigate('Reports');
  };

  const formatEmail = (email) => {
    if (!email) return 'N/A';
    return email;
  };

  const getInitials = (name) => {
    if (!name) return 'UN';
    return name.split(' ').map(word => word[0]).join('').toUpperCase();
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#374151" />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profile</Text>
          <Text style={styles.headerSubtitle}>Manage your account settings</Text>
        </View>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {getInitials(userData?.name)}
              </Text>
            </View>
            <View style={styles.onlineIndicator} />
          </View>
          
          <View style={styles.profileInfo}>
            <Text style={styles.userName}>{userData?.name || 'Unknown User'}</Text>
            <View style={styles.userIdContainer}>
              <MaterialIcons name="fingerprint" size={14} color="#6B7280" />
              <Text style={styles.userId}>ID: {userData?.userId || 'N/A'}</Text>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionSection}>
          <TouchableOpacity
            style={styles.viewReportsButton}
            onPress={handleViewReports}
            activeOpacity={0.9}
          >
            <MaterialIcons name="assessment" size={20} color="#374151" />
            <Text style={styles.viewReportsButtonText}>View Reports</Text>
            <MaterialIcons name="arrow-forward-ios" size={16} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* Account Info */}
        <View style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <MaterialIcons name="account-circle" size={20} color="#374151" />
            <Text style={styles.infoTitle}>Account Information</Text>
          </View>
          
          <View style={styles.infoList}>
            <View style={styles.infoItem}>
              <View style={styles.infoItemLeft}>
                <MaterialIcons name="person" size={20} color="#6B7280" />
                <Text style={styles.infoLabel}>Full Name</Text>
              </View>
              <Text style={styles.infoValue}>{userData?.name || 'N/A'}</Text>
            </View>
            
            <View style={styles.infoItem}>
              <View style={styles.infoItemLeft}>
                <MaterialIcons name="email" size={20} color="#6B7280" />
                <Text style={styles.infoLabel}>Email Address</Text>
              </View>
              <Text style={styles.infoValue}>{formatEmail(userData?.email)}</Text>
            </View>
            
            <View style={styles.infoItem}>
              <View style={styles.infoItemLeft}>
                <MaterialIcons name="verified" size={20} color="#059669" />
                <Text style={styles.infoLabel}>Verification Status</Text>
              </View>
              <Text style={[styles.infoValue, styles.verified]}>Verified</Text>
            </View>
          </View>
        </View>

        {/* Sign Out Button */}
        <View style={styles.signOutSection}>
          <TouchableOpacity
            style={styles.signOutButton}
            onPress={handleSignOut}
            disabled={isSigningOut}
            activeOpacity={0.9}
          >
            {isSigningOut ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <MaterialIcons name="logout" size={20} color="#fff" />
                <Text style={styles.signOutButtonText}>Sign Out</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* App Info */}
        <View style={styles.appInfo}>
          <Text style={styles.appInfoText}>Turmeric Analysis App</Text>
          <Text style={styles.appVersion}>Version 1.0.0</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 16, color: '#6B7280' },
  content: { flex: 1 },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    paddingVertical: 32,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerTitle: { fontSize: 28, fontWeight: '700', color: '#111827', marginBottom: 4 },
  headerSubtitle: { fontSize: 16, color: '#6B7280' },
  profileCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 24,
    marginTop: 24,
    borderRadius: 16,
    padding: 24,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  avatarContainer: { position: 'relative', marginRight: 16 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#374151',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 24, fontWeight: '700', color: '#FFFFFF' },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#059669',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  profileInfo: { flex: 1 },
  userName: { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 4 },
  userPhone: { fontSize: 16, color: '#6B7280', marginBottom: 8 },
  userIdContainer: { flexDirection: 'row', alignItems: 'center' },
  userId: { fontSize: 12, color: '#6B7280', marginLeft: 4 },
  actionSection: { paddingHorizontal: 24, marginTop: 16 },
  viewReportsButton: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  viewReportsButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
    flex: 1,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 24,
    marginTop: 16,
    borderRadius: 12,
    padding: 20,
  },
  infoHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  infoTitle: { fontSize: 16, fontWeight: '600', color: '#111827', marginLeft: 8 },
  infoList: { gap: 16 },
  infoItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoItemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  infoLabel: { fontSize: 14, color: '#6B7280', marginLeft: 12 },
  infoValue: { fontSize: 14, fontWeight: '600', color: '#111827' },
  verified: { color: '#059669' },
  signOutSection: { paddingHorizontal: 24, marginTop: 24 },
  signOutButton: {
    backgroundColor: '#DC2626',
    paddingVertical: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', marginLeft: 8 },
  appInfo: { alignItems: 'center', paddingVertical: 32 },
  appInfoText: { fontSize: 14, color: '#6B7280', marginBottom: 4 },
  appVersion: { fontSize: 12, color: '#9CA3AF' },
});

export default ProfileScreen;