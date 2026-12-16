const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The dashboard and mobile app use different React versions. Resolve React
// from mobile even for hoisted packages such as the community slider.
config.resolver.resolveRequest = (context, name, platform) => {
  if (name === 'react' || name.startsWith('react/')) {
    return context.resolveRequest({ ...context, originModulePath: __filename }, name, platform);
  }
  return context.resolveRequest(context, name, platform);
};

module.exports = config;
