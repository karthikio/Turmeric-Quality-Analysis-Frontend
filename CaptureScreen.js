import React, { useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Alert,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Dimensions,
  StatusBar,
  Modal,
  Animated,
  Easing,
  FlatList,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, addDoc } from 'firebase/firestore';
import { auth, db } from './config/firebaseConfig';
import { Image } from 'expo-image';


const { width } = Dimensions.get('window');
const API_BASE_URL = 'http://52.66.236.253'; // Replace with your actual backend IP and port


const CaptureScreen = ({ route, navigation }) => {
  const [selectedImages, setSelectedImages] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [showResults, setShowResults] = useState(false);
  const [userData, setUserData] = useState(null);
  const [isSaving, setIsSaving] = useState(false);


  // Use sampleInfo from the new structure
  const sampleInfo = route?.params?.sampleInfo; 


  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;


  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
        easing: Easing.out(Easing.cubic),
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
        easing: Easing.out(Easing.back(1.1)),
      })
    ]).start();
  }, []);


  React.useEffect(() => {
    loadUserData();
  }, []);


  const loadUserData = async () => {
    try {
      const storedUserData = await AsyncStorage.getItem('userData');
      if (storedUserData) {
        setUserData(JSON.parse(storedUserData));
      }
    } catch (error) {
      console.log('Error loading user data:', error);
    }
  };


  const animateProgress = () => {
    progressAnim.setValue(0);
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 5000,
      useNativeDriver: false,
      easing: Easing.linear,
    }).start();
  };


  const saveResultsToFirebase = async (analysisData) => {
    if (!sampleInfo) {
      console.error('No sample info available');
      return null;
    }


    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('No authenticated user');
      }


      const resultData = {
        // Sample Information
        sampleInfo: {
          name: sampleInfo.name,
          ownerName: sampleInfo.ownerName,
          ownerPhone: sampleInfo.ownerPhone
        },
        
        // Test Information
        testedBy: currentUser.uid,
        testedByName: userData?.userName || 'Unknown',
        testedByPhone: userData?.phoneNumber || 'Unknown',
        
        // Analysis Results
        analysisResults: {
          overallResults: analysisData.overall_results,
          individualImageResults: analysisData.individual_image_results,
          totalImages: selectedImages.length
        },
        
        // Metadata
        createdAt: new Date().toISOString(),
        testDate: new Date().toDateString(),
        testTime: new Date().toLocaleTimeString(),
        status: 'completed'
      };


      const docRef = await addDoc(collection(db, 'analysisResults'), resultData);
      console.log('Results saved with ID:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('Error saving results to Firebase:', error);
      throw error;
    }
  };


  const uploadAndAnalyze = async (imageUris) => {
    setIsAnalyzing(true);
    animateProgress();


    try {
      const formData = new FormData();
      
      // Add each image to formData
      imageUris.forEach((uri, index) => {
        formData.append('files', {
          uri: uri,
          type: 'image/jpeg',
          name: `turmeric_image_${index + 1}.jpg`,
        });
      });


      // Add analysis parameters
      formData.append('pixels_per_mm', '15');
      formData.append('min_area', '3000');


      const response = await fetch(`${API_BASE_URL}/analyze-multiple/`, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });


      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }


      const data = await response.json();


      if (data.overall_results.total_rhizomes === 0) {
        setIsAnalyzing(false);
        Alert.alert(
          "Detection Failed",
          "No turmeric pieces detected in any image. Please try clearer images.",
          [
            { 
              text: "Try Again", 
              style: "default",
              onPress: () => resetAnalysis()
            },
            { 
              text: "Use These Images Anyway", 
              style: "default",
              onPress: async () => {
                setResults(data);
                // Save to Firebase even if no detection
                try {
                  await saveResultsToFirebase(data);
                } catch (error) {
                  console.error('Failed to save results:', error);
                }
                setShowResults(true);
              }
            }
          ]
        );
        return;
      }


      setResults(data);
      
      // Save results to Firebase
      try {
        setIsSaving(true);
        await saveResultsToFirebase(data);
        console.log('Analysis results saved successfully');
      } catch (error) {
        console.error('Failed to save results:', error);
        Alert.alert(
          'Warning',
          'Analysis completed but failed to save results. The analysis data may not be stored.',
          [{ text: 'OK' }]
        );
      } finally {
        setIsSaving(false);
      }


      setTimeout(() => {
        setIsAnalyzing(false);
        setShowResults(true);
      }, 500);


    } catch (error) {
      setIsAnalyzing(false);
      setIsSaving(false);
      Alert.alert(
        "Analysis Failed",
        `Error: ${error.message}. Check your connection and try again.`,
        [
          { 
            text: "Retry", 
            style: "default", 
            onPress: () => uploadAndAnalyze(imageUris)
          },
          { 
            text: "Cancel", 
            style: "cancel", 
            onPress: () => resetAnalysis()
          }
        ]
      );
    }
  };


  const selectMultipleImages = async () => {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert("Permission Required", "Gallery access permission is needed.");
    return;
  }


     const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'], // Changed to array format
    quality: 0.7,
    allowsEditing: false,
    allowsMultipleSelection: true,
    selectionLimit: 3,
  });



   if (!result.canceled && result.assets && result.assets.length === 3) {
    const imageUris = result.assets.map(asset => asset.uri);
    setSelectedImages(imageUris);
    await uploadAndAnalyze(imageUris);
  } else if (!result.canceled && result.assets && result.assets.length < 3) {
    Alert.alert("Selection Required", "Please select exactly 3 images for analysis.");
  }
};


  const takePhotos = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert("Permission Required", "Camera permission is needed to take photos.");
      return;
    }


    const images = [];
    for (let i = 1; i <= 3; i++) {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.9,
        allowsEditing: false,
      });


      if (result.canceled) {
        Alert.alert("Cancelled", "Photo capture was cancelled.");
        return;
      }


      images.push(result.assets[0].uri);
    }


    setSelectedImages(images);
    await uploadAndAnalyze(images);
  };


  const resetAnalysis = () => {
    setSelectedImages([]);
    setResults(null);
    setShowResults(false);
  };


  const handleNewAnalysis = () => {
    setShowResults(false);
    resetAnalysis();
    navigation.goBack(); // Go back to sample owner screen
  };


  const removeImage = (index) => {
    const newImages = selectedImages.filter((_, i) => i !== index);
    setSelectedImages(newImages);
  };


  const renderImageItem = ({ item, index }) => (
    <View style={styles.imageItem}>
      <Image source={{ uri: item }} style={styles.selectedImage} />
      <Text style={styles.imageLabel}>Image {index + 1}</Text>
      <TouchableOpacity
        style={styles.removeButton}
        onPress={() => removeImage(index)}
        disabled={isAnalyzing}
      >
        <MaterialIcons name="close" size={16} color="#fff" />
      </TouchableOpacity>
    </View>
  );


  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialIcons name="arrow-back" size={24} color="#374151" />
          </TouchableOpacity>
          
          <View style={styles.headerInfo}>
            <View style={styles.iconContainer}>
              <MaterialIcons name="biotech" size={24} color="#374151" />
            </View>
            <Text style={styles.title}>Turmeric Analysis</Text>
            <Text style={styles.subtitle}>Sample Analysis (3 Images Required)</Text>
            
            {/* Updated to use sampleInfo instead of sampleOwner */}
            {sampleInfo && (
              <View style={styles.sampleInfo}>
                <Text style={styles.sampleInfoTitle}>Sample: {sampleInfo.name}</Text>
                <Text style={styles.sampleInfoText}>Owner: {sampleInfo.ownerName}</Text>
                <Text style={styles.sampleInfoPhone}>{sampleInfo.ownerPhone}</Text>
              </View>
            )}
          </View>
        </View>
      </View>


      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {selectedImages.length === 0 ? (
          <Animated.View style={[styles.uploadSection, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
            <View style={styles.uploadContainer}>
              <View style={styles.uploadIconContainer}>
                <MaterialIcons name="add-photo-alternate" size={48} color="#9CA3AF" />
              </View>
              <Text style={styles.uploadTitle}>Select 3 Images for Analysis</Text>
              <Text style={styles.uploadDescription}>
                Choose exactly 3 clear images of turmeric rhizomes for comprehensive quality assessment
              </Text>


              <View style={styles.buttonGroup}>
                <TouchableOpacity 
                  style={[styles.button, styles.primaryButton]} 
                  onPress={takePhotos} 
                  disabled={isAnalyzing} 
                  activeOpacity={0.9}
                >
                  <MaterialIcons name="camera-alt" size={20} color="#fff" style={styles.buttonIcon} />
                  <Text style={styles.primaryButtonText}>Take 3 Photos</Text>
                </TouchableOpacity>


                <TouchableOpacity 
                  style={[styles.button, styles.secondaryButton]} 
                  onPress={selectMultipleImages} 
                  disabled={isAnalyzing} 
                  activeOpacity={0.9}
                >
                  <MaterialIcons name="photo-library" size={20} color="#374151" style={styles.buttonIcon} />
                  <Text style={styles.secondaryButtonText}>Select from Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>
        ) : (
          <Animated.View style={[styles.analysisSection, { opacity: fadeAnim }]}>
            <Text style={styles.selectedImagesTitle}>Selected Images ({selectedImages.length}/3)</Text>
            
            <FlatList
              data={selectedImages}
              renderItem={renderImageItem}
              keyExtractor={(item, index) => index.toString()}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.imagesList}
            />


            {(isAnalyzing || isSaving) && (
              <>
                <View style={styles.analysisOverlay}>
                  <ActivityIndicator size="large" color="#374151" />
                  <Text style={styles.analysisText}>
                    {isAnalyzing ? 'Analyzing images...' : 'Saving results...'}
                  </Text>
                </View>


                <Animated.View style={styles.progressContainer}>
                  <Text style={styles.progressTitle}>
                    {isAnalyzing ? 'Processing Multiple Images' : 'Saving to Database'}
                  </Text>
                  <View style={styles.progressBar}>
                    <Animated.View
                      style={[
                        styles.progressFill,
                        {
                          width: progressAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: ['0%', '100%'],
                          }),
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.progressText}>
                    {isAnalyzing 
                      ? 'Detecting quality parameters across all images...' 
                      : 'Storing analysis results with sample information...'
                    }
                  </Text>
                </Animated.View>
              </>
            )}


            <TouchableOpacity 
              style={styles.newAnalysisButton} 
              onPress={resetAnalysis} 
              disabled={isAnalyzing || isSaving} 
              activeOpacity={0.9}
            >
              <MaterialIcons name="refresh" size={18} color="#374151" style={styles.buttonIcon} />
              <Text style={styles.newAnalysisButtonText}>New Analysis</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </ScrollView>


      <Modal visible={showResults} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setShowResults(false)}>
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleContainer}>
              <MaterialIcons name="assessment" size={22} color="#374151" />
              <Text style={styles.modalTitle}>Analysis Results</Text>
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={() => setShowResults(false)} activeOpacity={0.9}>
              <Text style={styles.closeButtonText}>Done</Text>
            </TouchableOpacity>
          </View>


          <ScrollView 
            style={styles.modalContent} 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalScrollContent}
          >
            {results && (
              <>
                {/* Updated Sample Info Card */}
                {sampleInfo && (
                  <View style={styles.sampleInfoCard}>
                    <View style={styles.sampleInfoHeader}>
                      <MaterialIcons name="science" size={20} color="#374151" />
                      <Text style={styles.sampleInfoCardTitle}>Sample Information</Text>
                    </View>
                    <View style={styles.sampleInfoDetails}>
                      <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Sample ID:</Text>
                        <Text style={styles.infoValue}>{sampleInfo.name}</Text>
                      </View>
                      <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Owner:</Text>
                        <Text style={styles.infoValue}>{sampleInfo.ownerName}</Text>
                      </View>
                      <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Phone:</Text>
                        <Text style={styles.infoValue}>{sampleInfo.ownerPhone}</Text>
                      </View>
                    </View>
                  </View>
                )}


                {/* Overall Summary */}
                <View style={styles.overallSummaryCard}>
                  <View style={styles.summaryHeader}>
                    <MaterialIcons name="summarize" size={24} color="#059669" />
                    <Text style={styles.summaryTitle}>Overall Results (All 3 Images)</Text>
                  </View>
                  <View style={styles.overallStats}>
                    <View style={styles.statRow}>
                      <Text style={styles.statLabel}>🌱 Total Rhizomes:</Text>
                      <Text style={styles.statValue}>{results.overall_results.total_rhizomes}</Text>
                    </View>
                    <View style={styles.statRow}>
                      <Text style={styles.statLabel}>🐛 Affected by Weevil:</Text>
                      <Text style={styles.statValue}>
                        {results.overall_results.total_affected_by_weevil} ({results.overall_results.overall_weevil_percentage}%)
                      </Text>
                    </View>
                    <View style={styles.statRow}>
                      <Text style={styles.statLabel}>🥀 Shriveled:</Text>
                      <Text style={styles.statValue}>
                        {results.overall_results.total_shriveled} ({results.overall_results.overall_shrivel_percentage}%)
                      </Text>
                    </View>
                  </View>
                </View>


                {/* Overall Dimension Statistics */}
                {results.overall_results.overall_dimension_stats && Object.keys(results.overall_results.overall_dimension_stats).length > 0 && (
                  <View style={styles.statsSection}>
                    <Text style={styles.sectionTitle}>📏 Overall Dimension Stats:</Text>
                    <View style={styles.dimensionStatsGrid}>
                      <View style={styles.dimensionGridRow}>
                        <View style={styles.dimensionGridItem}>
                          <Text style={styles.dimensionStatLabel}>Max Length</Text>
                          <Text style={styles.dimensionStatValue}>{results.overall_results.overall_dimension_stats.max_length} cm</Text>
                        </View>
                        <View style={styles.dimensionGridItem}>
                          <Text style={styles.dimensionStatLabel}>Max Width</Text>
                          <Text style={styles.dimensionStatValue}>{results.overall_results.overall_dimension_stats.max_width} cm</Text>
                        </View>
                      </View>
                      
                      <View style={styles.dimensionGridRow}>
                        <View style={styles.dimensionGridItem}>
                          <Text style={styles.dimensionStatLabel}>Min Length</Text>
                          <Text style={styles.dimensionStatValue}>{results.overall_results.overall_dimension_stats.min_length} cm</Text>
                        </View>
                        <View style={styles.dimensionGridItem}>
                          <Text style={styles.dimensionStatLabel}>Min Width</Text>
                          <Text style={styles.dimensionStatValue}>{results.overall_results.overall_dimension_stats.min_width} cm</Text>
                        </View>
                      </View>
                      
                      <View style={styles.dimensionGridRow}>
                        <View style={styles.dimensionGridItem}>
                          <Text style={styles.dimensionStatLabel}>Avg Length</Text>
                          <Text style={styles.dimensionStatValue}>{results.overall_results.overall_dimension_stats.avg_length} cm</Text>
                        </View>
                        <View style={styles.dimensionGridItem}>
                          <Text style={styles.dimensionStatLabel}>Avg Width</Text>
                          <Text style={styles.dimensionStatValue}>{results.overall_results.overall_dimension_stats.avg_width} cm</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                )}


                {/* Individual Image Results */}
                <Text style={styles.sectionTitle}>📷 Individual Image Results:</Text>
                {results.individual_image_results.map((imageResult, index) => (
                  <View key={index} style={styles.imageResultCard}>
                    <Text style={styles.imageResultTitle}>Image {imageResult.image_number}</Text>
                    
                    <View style={styles.imageStatsGrid}>
                      <View style={styles.imageStatItem}>
                        <Text style={styles.imageStatLabel}>Rhizomes:</Text>
                        <Text style={styles.imageStatValue}>{imageResult.rhizomes_detected}</Text>
                      </View>
                      <View style={styles.imageStatItem}>
                        <Text style={styles.imageStatLabel}>Weevil Holes:</Text>
                        <Text style={styles.imageStatValue}>
                          {imageResult.weevil_holes_stats.affected_rhizomes} ({imageResult.weevil_holes_stats.percentage_affected}%)
                        </Text>
                      </View>
                      <View style={styles.imageStatItem}>
                        <Text style={styles.imageStatLabel}>Shriveled:</Text>
                        <Text style={styles.imageStatValue}>
                          {imageResult.shriveled_rhizomes_stats.shriveled_count} ({imageResult.shriveled_rhizomes_stats.percentage_shriveled}%)
                        </Text>
                      </View>
                    </View>


                    {/* Annotated Image */}
                    {imageResult.annotated_image_url && (
                      <View style={styles.annotatedImageContainer}>
                        <Image 
                          source={`${API_BASE_URL}${imageResult.annotated_image_url}`}
                          style={styles.annotatedImage}
                          contentFit="contain"
                          onError={(error) => {
                            console.log('Expo Image error:', error);
                          }}
                        />
                      </View>
                    )}
                  </View>
                ))}


                {/* New Analysis Button */}
                <TouchableOpacity 
                  style={styles.newAnalysisButton} 
                  onPress={handleNewAnalysis}
                  activeOpacity={0.9}
                >
                  <MaterialIcons name="refresh" size={20} color="#374151" style={styles.buttonIcon} />
                  <Text style={styles.newAnalysisButtonText}>New Sample Analysis</Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};


const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF'  },
  header: { backgroundColor: '#FFFFFF', paddingHorizontal: 24, paddingVertical: 24, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  headerContent: { alignItems: 'center' },
  backButton: {
    position: 'absolute',
    left: 0,
    top: 12,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#F9FAFB',
  },
  headerInfo: { alignItems: 'center', paddingTop: 8 },
  iconContainer: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FEF3C7', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '700', color: '#111827', marginBottom: 4 },
  subtitle: { fontSize: 15, color: '#6B7280', fontWeight: '500', marginBottom: 12 },
  sampleInfo: { 
    alignItems: 'center', 
    backgroundColor: '#F9FAFB', 
    paddingHorizontal: 16, 
    paddingVertical: 8, 
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sampleInfoTitle: { fontSize: 14, color: '#374151', fontWeight: '600', marginBottom: 2 },
  sampleInfoText: { fontSize: 13, color: '#6B7280', marginBottom: 1 },
  sampleInfoPhone: { fontSize: 12, color: '#9CA3AF' },
  content: { flex: 1, backgroundColor: '#FAFAFA' },
  uploadSection: { padding: 24, flex: 1, justifyContent: 'center', minHeight: 500 },
  uploadContainer: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  uploadIconContainer: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#F9FAFB', justifyContent: 'center', alignItems: 'center', marginBottom: 20, borderWidth: 2, borderColor: '#E5E7EB', borderStyle: 'dashed' },
  uploadTitle: { fontSize: 20, fontWeight: '600', color: '#111827', marginBottom: 8, textAlign: 'center' },
  uploadDescription: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20, marginBottom: 28 },
  buttonGroup: { width: '100%', gap: 12 },
  button: { flexDirection: 'row', paddingVertical: 16, paddingHorizontal: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  buttonIcon: { marginRight: 8 },
  primaryButton: { backgroundColor: '#374151' },
  secondaryButton: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB' },
  primaryButtonText: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  secondaryButtonText: { fontSize: 16, fontWeight: '600', color: '#374151' },
  analysisSection: { padding: 24 },
  selectedImagesTitle: { fontSize: 18, fontWeight: '600', color: '#111827', marginBottom: 16 },
  imagesList: { marginBottom: 20 },
  imageItem: { position: 'relative', marginRight: 12, backgroundColor: '#FFFFFF', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#E5E7EB' },
  selectedImage: { width: 120, height: 120, backgroundColor: '#F3F4F6' },
  imageLabel: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.7)', color: '#FFFFFF', textAlign: 'center', padding: 4, fontSize: 12, fontWeight: '600' },
  removeButton: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(239, 68, 68, 0.9)', width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  analysisOverlay: { alignItems: 'center', padding: 20, backgroundColor: '#FFFFFF', borderRadius: 12, marginBottom: 20, borderWidth: 1, borderColor: '#E5E7EB' },
  analysisText: { fontSize: 16, fontWeight: '600', color: '#374151', marginTop: 12 },
  progressContainer: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: '#E5E7EB' },
  progressTitle: { fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 12, textAlign: 'center' },
  progressBar: { height: 4, backgroundColor: '#E5E7EB', borderRadius: 2, marginBottom: 10, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#FDE047', borderRadius: 2 },
  progressText: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  newAnalysisButton: { flexDirection: 'row', backgroundColor: '#FFFFFF', paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  newAnalysisButtonText: { fontSize: 15, fontWeight: '600', color: '#374151' },
  modalContainer: { flex: 1, backgroundColor: '#FFFFFF' },
  modalHeader: { backgroundColor: '#FFFFFF', paddingHorizontal: 24, paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitleContainer: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#111827', marginLeft: 10 },
  closeButton: { backgroundColor: '#374151', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8 },
  closeButtonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  modalContent: { flex: 1, padding: 24, backgroundColor: '#FAFAFA' },
  modalScrollContent: { flexGrow: 1, paddingBottom: 40 },
  
  // Updated sample info card styles
  sampleInfoCard: { 
    backgroundColor: '#FFFFFF', 
    borderRadius: 12, 
    padding: 16, 
    marginBottom: 16, 
    borderWidth: 1, 
    borderColor: '#E5E7EB' 
  },
  sampleInfoHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: 12 
  },
  sampleInfoCardTitle: { 
    fontSize: 16, 
    fontWeight: '600', 
    color: '#374151', 
    marginLeft: 8 
  },
  sampleInfoDetails: { 
    gap: 8 
  },
  infoRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center' 
  },
  infoLabel: { 
    fontSize: 14, 
    color: '#6B7280', 
    fontWeight: '500' 
  },
  infoValue: { 
    fontSize: 14, 
    fontWeight: '600', 
    color: '#111827' 
  },
  
  overallSummaryCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 20, marginBottom: 24, borderWidth: 1, borderColor: '#E5E7EB' },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  summaryTitle: { fontSize: 18, fontWeight: '600', color: '#111827', marginLeft: 12 },
  overallStats: { gap: 8 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  statLabel: { fontSize: 14, color: '#6B7280', fontWeight: '500', flex: 1 },
  statValue: { fontSize: 14, fontWeight: '600', color: '#111827' },
  statsSection: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 16 },
  imageResultCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  imageResultTitle: { fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 12 },
  imageStatsGrid: { gap: 8, marginBottom: 12 },
  imageStatItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  imageStatLabel: { fontSize: 13, color: '#6B7280', fontWeight: '500' },
  imageStatValue: { fontSize: 13, fontWeight: '600', color: '#111827' },
  annotatedImageContainer: { backgroundColor: '#F9FAFB', borderRadius: 8, padding: 8 },
  annotatedImage: { width: '100%', height: 200, borderRadius: 8, backgroundColor: '#FFFFFF' },
  dimensionStatsGrid: { gap: 12 },
  dimensionGridRow: { flexDirection: 'row', gap: 12 },
  dimensionGridItem: { flex: 1, backgroundColor: '#F9FAFB', borderRadius: 8, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  dimensionStatLabel: { fontSize: 12, color: '#6B7280', fontWeight: '500', textAlign: 'center', marginBottom: 4 },
  dimensionStatValue: { fontSize: 14, fontWeight: '700', color: '#111827', textAlign: 'center' },
});


export default CaptureScreen;
