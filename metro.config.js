const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// expo-sqlite na web precisa carregar o arquivo .wasm como asset.
config.resolver.assetExts.push('wasm');

module.exports = config;
