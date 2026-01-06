import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  ActivityIndicator,
  Modal,
  ScrollView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { auth, db } from '../config/firebaseConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ReportsScreen = ({ navigation }) => {
  const [reports, setReports] = useState([]);
  const [filteredReports, setFilteredReports] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [dateFilter, setDateFilter] = useState('all'); // all, today, week, month
  const [userData, setUserData] = useState(null);

  useEffect(() => {
    loadUserData();
    fetchReports();
  }, []);

  useEffect(() => {
    applyDateFilter();
  }, [reports, dateFilter]);

  const loadUserData = async () => {
    try {
      const storedUserData = await AsyncStorage.getItem('userData');
      if (storedUserData) {
        setUserData(JSON.parse(storedUserData));
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const fetchReports = async () => {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        Alert.alert('Error', 'User not authenticated');
        return;
      }

      const q = query(
        collection(db, 'analysisResults'),
        where('testedBy', '==', currentUser.uid),
        orderBy('createdAt', 'desc')
      );

      const querySnapshot = await getDocs(q);
      const reportsData = [];
      querySnapshot.forEach((doc) => {
        reportsData.push({
          id: doc.id,
          ...doc.data()
        });
      });

      setReports(reportsData);
    } catch (error) {
      console.error('Error fetching reports:', error);
      Alert.alert('Error', 'Failed to load reports. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const applyDateFilter = () => {
    const now = new Date();
    let filtered = reports;

    switch (dateFilter) {
      case 'today':
        filtered = reports.filter(report => {
          const reportDate = new Date(report.createdAt);
          return reportDate.toDateString() === now.toDateString();
        });
        break;
      case 'week':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        filtered = reports.filter(report => {
          const reportDate = new Date(report.createdAt);
          return reportDate >= weekAgo;
        });
        break;
      case 'month':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        filtered = reports.filter(report => {
          const reportDate = new Date(report.createdAt);
          return reportDate >= monthAgo;
        });
        break;
      default:
        filtered = reports;
    }

    setFilteredReports(filtered);
  };

  const handleReportPress = (report) => {
    setSelectedReport(report);
    setShowReportModal(true);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getFilterLabel = (filter) => {
    switch (filter) {
      case 'today': return 'Today';
      case 'week': return 'This Week';
      case 'month': return 'This Month';
      default: return 'All Time';
    }
  };

  const renderReportItem = ({ item }) => (
    <TouchableOpacity
      style={styles.reportItem}
      onPress={() => handleReportPress(item)}
      activeOpacity={0.9}
    >
      <View style={styles.reportHeader}>
        <View style={styles.reportTitleContainer}>
          <MaterialIcons name="science" size={20} color="#374151" />
          <Text style={styles.reportTitle}>{item.sampleInfo?.name || 'Unknown Sample'}</Text>
        </View>
        <Text style={styles.reportDate}>{formatDate(item.createdAt)}</Text>
      </View>

      <View style={styles.reportDetails}>
        <Text style={styles.ownerName}>Owner: {item.sampleInfo?.ownerName || 'N/A'}</Text>
        <Text style={styles.ownerPhone}>{item.sampleInfo?.ownerPhone || 'N/A'}</Text>
      </View>

      <View style={styles.reportStats}>
        <View style={styles.statChip}>
          <Text style={styles.statLabel}>Rhizomes:</Text>
          <Text style={styles.statValue}>{item.analysisResults?.overallResults?.total_rhizomes || 0}</Text>
        </View>
        <View style={styles.statChip}>
          <Text style={styles.statLabel}>Weevil:</Text>
          <Text style={styles.statValue}>{item.analysisResults?.overallResults?.overall_weevil_percentage || 0}%</Text>
        </View>
        <View style={styles.statChip}>
          <Text style={styles.statLabel}>Shriveled:</Text>
          <Text style={styles.statValue}>{item.analysisResults?.overallResults?.overall_shrivel_percentage || 0}%</Text>
        </View>
      </View>

      <View style={styles.viewMoreContainer}>
        <Text style={styles.viewMoreText}>Tap to view details</Text>
        <MaterialIcons name="arrow-forward-ios" size={14} color="#9CA3AF" />
      </View>
    </TouchableOpacity>
  );

  const renderReportModal = () => {
    if (!selectedReport) return null;

    const results = selectedReport.analysisResults;

    return (
      <Modal
        visible={showReportModal}
        animationType="slide"
        presentationStyle="formSheet"
        onRequestClose={() => setShowReportModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleContainer}>
              <MaterialIcons name="assessment" size={22} color="#374151" />
              <Text style={styles.modalTitle}>{selectedReport.sampleInfo?.name}</Text>
            </View>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowReportModal(false)}
              activeOpacity={0.9}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            {/* Sample Info */}
            <View style={styles.modalSection}>
              <Text style={styles.sectionTitle}>📋 Sample Information</Text>
              <View style={styles.infoGrid}>
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Sample ID:</Text>
                  <Text style={styles.infoValue}>{selectedReport.sampleInfo?.name}</Text>
                </View>
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Owner:</Text>
                  <Text style={styles.infoValue}>{selectedReport.sampleInfo?.ownerName}</Text>
                </View>
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Phone:</Text>
                  <Text style={styles.infoValue}>{selectedReport.sampleInfo?.ownerPhone}</Text>
                </View>
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Analyzed:</Text>
                  <Text style={styles.infoValue}>{formatDate(selectedReport.createdAt)}</Text>
                </View>
              </View>
            </View>

            {/* Overall Results */}
            <View style={styles.modalSection}>
              <Text style={styles.sectionTitle}>📊 Overall Results</Text>
              <View style={styles.resultsGrid}>
                <View style={styles.resultItem}>
                  <Text style={styles.resultValue}>{results?.overallResults?.total_rhizomes || 0}</Text>
                  <Text style={styles.resultLabel}>Total Rhizomes</Text>
                </View>
                <View style={styles.resultItem}>
                  <Text style={[styles.resultValue, styles.weevilValue]}>
                    {results?.overallResults?.overall_weevil_percentage || 0}%
                  </Text>
                  <Text style={styles.resultLabel}>Weevil Affected</Text>
                </View>
                <View style={styles.resultItem}>
                  <Text style={[styles.resultValue, styles.shriveledValue]}>
                    {results?.overallResults?.overall_shrivel_percentage || 0}%
                  </Text>
                  <Text style={styles.resultLabel}>Shriveled</Text>
                </View>
              </View>
            </View>

            {/* Dimensions */}
            {results?.overallResults?.overall_dimension_stats && (
              <View style={styles.modalSection}>
                <Text style={styles.sectionTitle}>📏 Dimension Statistics</Text>
                <View style={styles.dimensionGrid}>
                  <View style={styles.dimensionItem}>
                    <Text style={styles.dimensionLabel}>Avg Length</Text>
                    <Text style={styles.dimensionValue}>
                      {results.overallResults.overall_dimension_stats.avg_length} cm
                    </Text>
                  </View>
                  <View style={styles.dimensionItem}>
                    <Text style={styles.dimensionLabel}>Avg Width</Text>
                    <Text style={styles.dimensionValue}>
                      {results.overallResults.overall_dimension_stats.avg_width} cm
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Individual Images */}
            <View style={styles.modalSection}>
              <Text style={styles.sectionTitle}>📷 Individual Results</Text>
              {results?.individualImageResults?.map((imageResult, index) => (
                <View key={index} style={styles.imageResultCard}>
                  <Text style={styles.imageResultTitle}>Image {imageResult.image_number}</Text>
                  <View style={styles.imageResultStats}>
                    <Text style={styles.imageResultStat}>
                      Rhizomes: {imageResult.rhizomes_detected}
                    </Text>
                    <Text style={styles.imageResultStat}>
                      Weevil: {imageResult.weevil_holes_stats?.percentage_affected || 0}%
                    </Text>
                    <Text style={styles.imageResultStat}>
                      Shriveled: {imageResult.shriveled_rhizomes_stats?.percentage_shriveled || 0}%
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#374151" />
          <Text style={styles.loadingText}>Loading reports...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialIcons name="arrow-back" size={24} color="#374151" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Analysis Reports</Text>
          <View style={styles.headerRight} />
        </View>
        
        {/* Filter Buttons */}
        <View style={styles.filterContainer}>
          {['all', 'today', 'week', 'month'].map(filter => (
            <TouchableOpacity
              key={filter}
              style={[
                styles.filterButton,
                dateFilter === filter && styles.filterButtonActive
              ]}
              onPress={() => setDateFilter(filter)}
            >
              <Text style={[
                styles.filterButtonText,
                dateFilter === filter && styles.filterButtonTextActive
              ]}>
                {getFilterLabel(filter)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Reports List */}
      <View style={styles.content}>
        {filteredReports.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialIcons name="assessment" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>No Reports Found</Text>
            <Text style={styles.emptyDescription}>
              {dateFilter === 'all' 
                ? 'Start analyzing samples to see reports here'
                : `No reports found for ${getFilterLabel(dateFilter).toLowerCase()}`
              }
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredReports}
            renderItem={renderReportItem}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>

      {renderReportModal()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA',   },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 16, color: '#6B7280' },
  header: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  backButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#F9FAFB',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  headerRight: { width: 40 },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterButtonActive: {
    backgroundColor: '#374151',
    borderColor: '#374151',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  content: { flex: 1 },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyDescription: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  listContent: { paddingVertical: 16 },
  reportItem: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 24,
    marginBottom: 12,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  reportTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  reportTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginLeft: 8,
    flex: 1,
  },
  reportDate: {
    fontSize: 12,
    color: '#6B7280',
  },
  reportDetails: {
    marginBottom: 12,
  },
  ownerName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 2,
  },
  ownerPhone: {
    fontSize: 12,
    color: '#6B7280',
  },
  reportStats: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  statChip: {
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginRight: 4,
  },
  statValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  viewMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  viewMoreText: {
    fontSize: 12,
    color: '#9CA3AF',
    marginRight: 4,
  },
  modalContainer: { flex: 1, backgroundColor: '#FFFFFF' },
  modalHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginLeft: 10,
  },
  closeButton: {
    backgroundColor: '#374151',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  closeButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  modalContent: {
    flex: 1,
    padding: 24,
    backgroundColor: '#FAFAFA',
  },
  modalSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  infoGrid: { gap: 8 },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  infoLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  resultsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  resultItem: { alignItems: 'center' },
  resultValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 4,
  },
  weevilValue: { color: '#DC2626' },
  shriveledValue: { color: '#F59E0B' },
  resultLabel: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  dimensionGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  dimensionItem: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  dimensionLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  dimensionValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  imageResultCard: {
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  imageResultTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 6,
  },
  imageResultStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  imageResultStat: {
    fontSize: 12,
    color: '#6B7280',
  },
});

export default ReportsScreen;
