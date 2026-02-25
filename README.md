# Outside Message

![RoomOS-Yes](https://img.shields.io/badge/RoomOS-Compatible-green.svg?style=for-the-badge&logo=cisco) ![MTR-Warning](https://img.shields.io/badge/MTR-Compatible-green.svg?style=for-the-badge&logo=microsoftteams)

Macro designed to allow sending a message to a VC System from a **Paired** Outside Navigator

Supported in both RoomOS and MTR Modes (as long as the Outside Navigator is configured in RoomOS mode)

If you are using a Navigator in **Standalone** mode, please refer to the original macro from Darren Henwood [Macro-for-Outside-Nav](https://github.com/dhenwood/Macro-for-Outside-Nav)

### Screen Shots

![img1.png](img/img1.png)

## Deployment

1. Download the macro file from this Repository - `OutsideMessage.js`
2. Update the Parameters, outlined at the top of the Macro. (variable are outlined below)
3. Upload to your Cisco device and activate.
4. Use the buttons on the Navigator to send messages to the inside room

Logs from the Macro Console (specifically the Debug level which is not shown by default) can assist in isolating issues.

## Debugging

The macro logs detailed information to the console at the Debug level. Enable debug logging in the macro console to troubleshoot issues with message delivery or panel configuration.

## Variables

### Macro Options

| Name | Type | Default | Description
| ---- | ---- | ------- | -----------
| **Outside Panel Settings**
| panelName | string | `Message Inside` | Name of the panel displayed to the user
| pageName | string | `Send Message` | Name of the page within the panel
| pageFooter | string | `see macro` | Mesage shown at bottom of the panel
| messages | array | See macro | Array of message objects with `panel` and `message` properties
| **Inside Message Settings**
| alertDuration | number | `10` | Duration in seconds the alert message is displayed
| alertText | string | `Message from Outside Room` | Header text shown in the alert
| playTone | boolean | `true` | Whether to play a notification tone when message is sent
| **Parameters**
| panelId | string | `outsideMessage` | Panel identifier for the UI element
| widgetPrefix | string | `om-` | Prefix used for UI Widget identifiers
| cooldown | number | `3` | Minimum seconds between messages to prevent spam
| logDebug | boolean | `false` | Increase log output to help with troubleshootin

## Support

In case you've found a bug, please [open an issue on GitHub](../../../issues).

## Disclaimer

This macro is NOT guaranteed to be bug free and production quality.

## Credits

- Darren Henwood for creating the basis for this macro [Macro-for-Outside-Nav](https://github.com/dhenwood/Macro-for-Outside-Nav)
