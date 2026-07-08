# Outside Message

![RoomOS-Yes](https://img.shields.io/badge/RoomOS-Compatible-green.svg?style=for-the-badge&logo=cisco) ![MTR-Warning](https://img.shields.io/badge/MTR-Compatible-green.svg?style=for-the-badge&logo=microsoftteams)

Macro designed to allow sending a message to a VC System from a **Paired** Outside Navigator

Supported in both RoomOS and MTR Modes (as long as the Outside Navigator is configured in RoomOS mode)

If you are using a Navigator in **Standalone** mode, please refer to the original macro from Darren Henwood
[Macro-for-Outside-Nav](https://github.com/dhenwood/Macro-for-Outside-Nav)

### Screen Shots

![img1.png](img/img1.png)

## Deployment

1. Download the macro file from this Repository - `OutsideMessage.js`
2. Update the Parameters, outlined at the top of the Macro. (variables are outlined below)
3. Upload to your Cisco device and activate.
4. Use the buttons on the Navigator to send messages to the inside room

Messages are sent from the outside Navigator to the room display (`OSD`). When replies are enabled, the inside Navigator (`Controller`) is prompted for a reply and the selected reply is returned to the outside Navigator (`RoomScheduler`).

Logs from the Macro Console (specifically the Debug level which is not shown by default) can assist in isolating issues.

## Debugging

The macro logs detailed information to the console at the Debug level. Enable debug logging in the macro console to troubleshoot issues with message delivery or panel configuration.

## Variables

### Macro Options

| Name | Type | Default | Description
| ---- | ---- | ------- | -----------
| **Outside Panel Settings**
| panelName | string | `Room Message` | Name of the panel displayed to the user
| pageName | string | `Send Room Message` | Name of the page within the panel
| pageFooter | string | `Selected message appears on the room display.` | Message shown at bottom of the panel
| messages | array | See macro | Array of up to 5 message strings shown on the Navigator and sent to the room display. The limit is fixed by the xAPI prompt dialog.
| **Inside Message Settings**
| alertDuration | number | `10` | Duration in seconds the alert message is displayed
| alertText | string | `Message from Outside` | Header text shown in the alert
| playTone | boolean | `true` | Whether to play a notification tone when message is sent
| **Reply Settings**
| enableReplies | boolean | `true` | Whether to show reply options on the inside Navigator
| replyPromptText | string | `Reply to the person outside?` | Text shown above reply options on the inside Navigator
| replyAlertDuration | number | `10` | Duration in seconds the reply alert is displayed
| replyAlertText | string | `Reply from the room` | Body text shown on the outside Navigator reply alert
| replyFeedbackId | string | `om-reply` | Feedback ID used to identify reply prompt responses
| replies | array | See macro | Array of up to 5 reply strings shown on the inside Navigator and sent back outside. The limit is fixed by the xAPI prompt dialog.
| **Parameters**
| panelId | string | `outsideMessage` | Panel identifier for the UI element
| widgetPrefix | string | `om-` | Prefix used for UI Widget identifiers
| cooldown | number | `3` | Minimum seconds between messages to prevent spam
| timeoutPanel | number | `20` | Duration in seconds before the outside Navigator panel auto-closes
| logDebug | boolean | `true` | Increase log output to help with troubleshooting

## Support

In case you've found a bug, please [open an issue on GitHub](../../../issues).

## Disclaimer

This macro is NOT guaranteed to be bug free and production quality.

## Credits

- Darren Henwood for creating the basis for this macro [Macro-for-Outside-Nav](https://github.com/dhenwood/Macro-for-Outside-Nav)
