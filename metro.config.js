const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

// Force Metro to advertise on the Wi-Fi IP instead of VPN or localhost.
// Update this if your Wi-Fi IP changes (run `ipconfig` or check network settings).
process.env.REACT_NATIVE_PACKAGER_HOSTNAME =
  process.env.REACT_NATIVE_PACKAGER_HOSTNAME || '192.168.98.144'

module.exports = config
