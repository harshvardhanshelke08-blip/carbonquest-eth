const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

config.resolver.extraNodeModules = {
  buffer: require.resolve('buffer'),
  stream: require.resolve('readable-stream'),
  crypto: require.resolve('react-native-get-random-values'),
  http: path.resolve(__dirname, 'services/empty-module.js'),
  https: path.resolve(__dirname, 'services/empty-module.js'),
  os: path.resolve(__dirname, 'services/empty-module.js'),
  fs: path.resolve(__dirname, 'services/empty-module.js'),
  net: path.resolve(__dirname, 'services/empty-module.js'),
  tls: path.resolve(__dirname, 'services/empty-module.js'),
};

module.exports = config;
