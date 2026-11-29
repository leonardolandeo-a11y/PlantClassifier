const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [
  ...config.watchFolders,
  path.resolve(__dirname, '../frontend/src'),
  path.resolve(__dirname, '../frontend/public/images'),
];
// Shared hooks and Expo must resolve the same React instance.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const fromMobile = moduleName === 'react' || moduleName.startsWith('react/') || moduleName === 'react-native/asset-registry';
  return context.resolveRequest(fromMobile ? {...context, originModulePath: path.join(__dirname, 'index.ts')} : context, moduleName, platform);
};
module.exports = config;
