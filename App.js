import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './config/firebaseConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, View, StyleSheet } from 'react-native';

import AuthScreen from './screens/AuthScreen';
import UserRegistrationScreen from './screens/UserRegistrationScreen';
import MainTabs from './navigation/MainTabs';

const Stack = createStackNavigator();

const LoadingScreen = () => (
  <View style={styles.loadingContainer}>
    <ActivityIndicator size="large" color="#374151" />
  </View>
);

export default function App() {
  const [user, setUser] = useState(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      console.log('Auth state changed:', user ? 'User signed in' : 'User signed out');
      
      if (user) {
        setUser(user);
        
        try {
          // Check if user is registered in Firestore
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          
          if (userDoc.exists()) {
            const userData = userDoc.data();
            setIsRegistered(true);
            
            // Save to AsyncStorage for quick access
            const localUserData = {
              userId: user.uid,
              userName: userData.name,
              phoneNumber: user.phoneNumber
            };
            
            await AsyncStorage.setItem('userData', JSON.stringify(localUserData));
            console.log('User data loaded and cached');
          } else {
            console.log('User not registered in Firestore');
            setIsRegistered(false);
          }
        } catch (error) {
          console.error('Error checking user registration:', error);
          setIsRegistered(false);
        }
      } else {
        setUser(null);
        setIsRegistered(false);
        await AsyncStorage.removeItem('userData');
        await AsyncStorage.removeItem('authenticatedUser');
      }
      
      setIsLoading(false);
    });

    return unsubscribe;
  }, []);

  const handleAuthSuccess = (authenticatedUser) => {
    console.log('Authentication successful:', authenticatedUser.uid);
    setUser(authenticatedUser);
  };

  const handleRegistrationComplete = (userData) => {
    console.log('Registration completed for:', userData.name);
    setIsRegistered(true);
  };

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <Stack.Screen name="Auth">
            {() => <AuthScreen onAuthSuccess={handleAuthSuccess} />}
          </Stack.Screen>
        ) : !isRegistered ? (
          <Stack.Screen name="Registration">
            {() => (
              <UserRegistrationScreen 
                user={user} 
                onRegistrationComplete={handleRegistrationComplete} 
              />
            )}
          </Stack.Screen>
        ) : (
          <Stack.Screen name="MainTabs" component={MainTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});
