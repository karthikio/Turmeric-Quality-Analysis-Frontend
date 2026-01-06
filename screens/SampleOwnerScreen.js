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
  Platform,
  ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { auth, db } from '../config/firebaseConfig';

const SampleOwnerScreen = ({ navigation }) => {
  const [sampleName, setSampleName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingUniqueness, setIsCheckingUniqueness] = useState(false);

  const formatPhoneNumber = (text) => {
    // Remove all non-numeric characters except +
    const cleaned = text.replace(/[^\d+]/g, '');
    
    // Ensure it starts with +
    if (cleaned && !cleaned.startsWith('+')) {
      return '+' + cleaned;
    }
    
    return cleaned;
  };

  const handlePhoneNumberChange = (text) => {
    const formatted = formatPhoneNumber(text);
    setOwnerPhone(formatted);
  };

  const generateSampleId = () => {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.random().toString(36).substring(2, 5).toUpperCase();
    return `TUR-${timestamp}-${random}`;
  };

  const checkSampleNameUniqueness = async (sampleName) => {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) return false;

      const q = query(
        collection(db, 'analysisResults'),
        where('testedBy', '==', currentUser.uid),
        where('sampleInfo.name', '==', sampleName.trim())
      );
      
      const querySnapshot = await getDocs(q);
      return querySnapshot.empty; // Returns true if unique (no documents found)
    } catch (error) {
      console.error('Error checking uniqueness:', error);
      return false;
    }
  };

  const validateForm = async () => {
    if (!sampleName.trim()) {
      Alert.alert('Error', 'Please enter the sample name/ID');
      return false;
    }

    if (sampleName.trim().length < 3) {
      Alert.alert('Error', 'Sample name/ID must be at least 3 characters long');
      return false;
    }

    if (!ownerName.trim()) {
      Alert.alert('Error', 'Please enter the sample owner name');
      return false;
    }

    if (ownerName.trim().length < 2) {
      Alert.alert('Error', 'Owner name must be at least 2 characters long');
      return false;
    }

    if (!ownerPhone.trim()) {
      Alert.alert('Error', 'Please enter the sample owner phone number');
      return false;
    }

    // Basic phone number validation
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    if (!phoneRegex.test(ownerPhone.trim())) {
      Alert.alert('Error', 'Please enter a valid phone number with country code (e.g., +1234567890)');
      return false;
    }

    // Check sample name uniqueness
    setIsCheckingUniqueness(true);
    const isUnique = await checkSampleNameUniqueness(sampleName);
    setIsCheckingUniqueness(false);

    if (!isUnique) {
      Alert.alert(
        'Duplicate Sample Name',
        'This sample name/ID already exists in your records. Please use a different name or click "Generate ID" for a unique identifier.',
        [{ text: 'OK' }]
      );
      return false;
    }

    return true;
  };

  const handleProceed = async () => {
    const isValid = await validateForm();
    if (!isValid) {
      return;
    }

    setIsLoading(true);
    
    // Navigate to capture screen with sample data
    setTimeout(() => {
      setIsLoading(false);
      navigation.navigate('CaptureAnalysis', {
        sampleInfo: {
          name: sampleName.trim(),
          ownerName: ownerName.trim(),
          ownerPhone: ownerPhone.trim()
        }
      });
    }, 300);
  };

  const handleGenerateId = () => {
    const newId = generateSampleId();
    setSampleName(newId);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <View style={styles.header}>
              <View style={styles.iconContainer}>
                <MaterialIcons name="science" size={32} color="#374151" />
              </View>
              <Text style={styles.title}>Sample Information</Text>
              <Text style={styles.subtitle}>
                Enter sample details and owner information before analysis
              </Text>
            </View>

            <View style={styles.form}>
              {/* Sample Name/ID Field */}
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Sample Name/ID *</Text>
                  <TouchableOpacity 
                    style={styles.generateButton}
                    onPress={handleGenerateId}
                  >
                    <MaterialIcons name="auto-awesome" size={14} color="#374151" />
                    <Text style={styles.generateButtonText}>Generate ID</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={styles.input}
                  value={sampleName}
                  onChangeText={setSampleName}
                  placeholder="Enter unique sample name or ID"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="characters"
                  maxLength={30}
                />
                <Text style={styles.fieldHint}>
                  This will be used to identify your sample in reports
                </Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Sample Owner Name *</Text>
                <TextInput
                  style={styles.input}
                  value={ownerName}
                  onChangeText={setOwnerName}
                  placeholder="Enter owner's full name"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="words"
                  autoCompleteType="name"
                  textContentType="name"
                  maxLength={50}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Sample Owner Phone Number *</Text>
                <TextInput
                  style={styles.input}
                  value={ownerPhone}
                  onChangeText={handlePhoneNumberChange}
                  placeholder="+1 234 567 8900"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="phone-pad"
                  autoCompleteType="tel"
                  textContentType="telephoneNumber"
                  maxLength={17}
                />
              </View>

              <View style={styles.instructionContainer}>
                <MaterialIcons name="info" size={16} color="#6B7280" />
                <Text style={styles.instructionText}>
                  Include country code for phone number (e.g., +1 for US, +91 for India)
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.button, 
                  (isLoading || isCheckingUniqueness || !sampleName.trim() || !ownerName.trim() || !ownerPhone.trim()) && styles.buttonDisabled
                ]}
                onPress={handleProceed}
                disabled={isLoading || isCheckingUniqueness || !sampleName.trim() || !ownerName.trim() || !ownerPhone.trim()}
              >
                {(isLoading || isCheckingUniqueness) ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <MaterialIcons name="arrow-forward" size={20} color="#fff" />
                    <Text style={styles.buttonText}>
                      {isCheckingUniqueness ? 'Validating...' : 'Proceed to Analysis'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.infoCard}>
              <MaterialIcons name="security" size={20} color="#059669" />
              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>Data Privacy</Text>
                <Text style={styles.infoDescription}>
                  Sample information is stored securely and used only for analysis tracking and reporting purposes.
                </Text>
              </View>
            </View>

            <View style={styles.spacer} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', paddingTop:50 },
  keyboardView: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { 
    flex: 1, 
    padding: 24, 
    justifyContent: 'center',
    minHeight: 700,
  },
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
  title: { 
    fontSize: 28, 
    fontWeight: '700', 
    color: '#111827', 
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: { 
    fontSize: 16, 
    color: '#6B7280', 
    textAlign: 'center', 
    lineHeight: 24,
    paddingHorizontal: 20,
  },
  form: { width: '100%', marginBottom: 32 },
  inputGroup: { marginBottom: 24 },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: { 
    fontSize: 16, 
    fontWeight: '600', 
    color: '#374151',
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  generateButtonText: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '600',
    marginLeft: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    color: '#111827',
    backgroundColor: '#FFFFFF'
  },
  fieldHint: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 24,
  },
  instructionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 32,
  },
  instructionText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 6,
    flex: 1,
    lineHeight: 18,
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
  buttonText: { 
    color: '#FFFFFF', 
    fontSize: 16, 
    fontWeight: '600', 
    marginLeft: 8 
  },
  infoCard: {
    backgroundColor: '#ECFDF5',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  infoContent: { marginLeft: 12, flex: 1 },
  infoTitle: { 
    fontSize: 14, 
    color: '#065F46', 
    marginBottom: 4, 
    fontWeight: '600' 
  },
  infoDescription: { 
    fontSize: 12, 
    color: '#059669', 
    lineHeight: 16 
  },
  spacer: { height: 50 }
});

export default SampleOwnerScreen;
