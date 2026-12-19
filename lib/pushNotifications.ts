import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { customerSupabase, supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

async function registerPushDevice(client: typeof supabase, language: 'ar' | 'tr' | 'en'): Promise<string | null> {
  if (!client || Platform.OS === 'web') return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('orders', {
      name: 'Orders and memberships',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#b86b3c',
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted') permission = await Notifications.requestPermissionsAsync();
  if (permission.status !== 'granted') return null;

  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw new Error('EXPO_PROJECT_ID_MISSING');
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const { error } = await client.rpc('register_push_device', {
    p_expo_push_token: token,
    p_language: language,
  });
  if (error) throw error;
  return token;
}

export const registerCustomerPushDevice = (language: 'ar' | 'tr' | 'en') => registerPushDevice(customerSupabase, language);
export const registerStaffPushDevice = (language: 'ar' | 'tr' | 'en') => registerPushDevice(customerSupabase, language);

async function unregisterPushDevice(client: typeof supabase, token: string | null) {
  if (!client || !token) return;
  const { error } = await client.rpc('unregister_push_device', { p_expo_push_token: token });
  if (error) throw error;
}

export const unregisterCustomerPushDevice = (token: string | null) => unregisterPushDevice(customerSupabase, token);
export const unregisterStaffPushDevice = (token: string | null) => unregisterPushDevice(customerSupabase, token);
