const { AndroidConfig, withStringsXml } = require('expo/config-plugins');

/** The name under the icon on Android. iOS has its own in app.json, because `name` also names the Xcode project. */
module.exports = (config, name) =>
  withStringsXml(config, (c) => {
    c.modResults = AndroidConfig.Strings.setStringItem([{ $: { name: 'app_name' }, _: name }], c.modResults);
    return c;
  });
