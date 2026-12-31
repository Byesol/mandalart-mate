import {Stack} from 'expo-router';
import {color} from '../../../ui/theme';

export const unstable_settings = {initialRouteName: 'index'};
export default function Layout() {
  return <Stack screenOptions={{headerShown: false, contentStyle: {backgroundColor: color.bg}}} />;
}
