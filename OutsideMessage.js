/* eslint-disable no-console */
/*
# Outside Message Macro
# Remixed by Jeremy Willans
# Original Macro by Darren Henwood
#
# USE AT OWN RISK, MACRO NOT FULLY TESTED NOR SUPPLIED WITH ANY GUARANTEE
#
# Usage - Macro designed to allow sending a message to a VC System
#         from a paired Outside Navigator running in Room Scheduler mode.
#
# Note: If you are using your Navigator in Standalone Mode, please refer to the original macro.
# https://github.com/dhenwood/Macro-for-Outside-Nav
#
*/

// eslint-disable-next-line import-x/no-unresolved
import xapi from 'xapi';

const config = {
  // Outside Panel Settings
  panelName: 'Message Inside',
  pageName: 'Send Message',
  pageFooter: 'The corresponding message will be displayed on the screen inside the meeting room.',
  // Inside Message Settings
  alertDuration: 10,
  alertText: 'Message from Outside Room',
  playTone: true,
  // Parameters
  panelId: 'outsideMessage',
  widgetPrefix: 'om-',
  cooldown: 3, // seconds
  timeoutPanel: 15, // seconds
  logDebug: true,
};

const messages = [
  // Message Shown on Navigator ---- Message shown in Room //
  { panel: 'Can you pop out?', message: 'Can you pop out?' },
  { panel: 'I\'ve this room booked', message: 'I have this room booked' },
  { panel: 'Will you be long?', message: 'Will you be long?' },
  { panel: 'Free coffee out here!', message: 'Free coffee out here!' },
];

// ----- EDIT BELOW THIS LINE AT OWN RISK ----- //

const version = '0.0.1';

// eslint-disable-next-line no-undef
const macroName = _main_macro_name();

let lastMessageSentAt = 0;
let panelTimeout;

// Creates a mapping between widget IDs and their corresponding messages.
function getWidgetMessageMap() {
  return messages.reduce((acc, item, index) => {
    acc[`${config.widgetPrefix}option${index + 1}`] = item.message;
    return acc;
  }, {});
}

// Sets or resets the panel auto-close timeout.
function setPanelTimeout() {
  clearTimeout(panelTimeout);
  panelTimeout = setTimeout(() => {
    if (config.logDebug) console.debug('Panel Timeout.. closing');
    xapi.Command.UserInterface.Extensions.Panel.Close({ Target: 'RoomScheduler' });
  }, config.timeoutPanel * 1000);
}

// Sends a message from the outside Navigator to the inside room display.
async function sendMessage(message) {
  try {
    if (config.logDebug) console.debug('Sending message to Inside Display');
    await xapi.Command.UserInterface.Message.Alert.Display({
      Duration: config.alertDuration,
      Target: 'OSD',
      Text: config.alertText,
      Title: message,
    });
    await xapi.Command.UserInterface.Extensions.Panel.Close({ Target: 'RoomScheduler' });
    if (config.playTone) {
      await xapi.Command.Audio.Sound.Play({ Loop: 'Off', Sound: 'Announcement' });
    }
  } catch (error) {
    console.error('OutsideMessage: failed to send message', error);
  }
}

// Initializes event listeners for panel interactions.
function setupListener() {
  if (config.logDebug) console.debug('Setup Widget Action listener');
  const widgetMessageMap = getWidgetMessageMap();

  xapi.Event.UserInterface.Extensions.Widget.Action.on(async (event) => {
    if (event.Type !== 'pressed') return;

    const message = widgetMessageMap[event.WidgetId];
    if (!message) return;

    const now = Date.now();
    if (now - lastMessageSentAt < config.cooldown * 1000) {
      if (config.logDebug) console.debug('OutsideMessage: cooldown active, message ignored');
      return;
    }

    lastMessageSentAt = now;
    await sendMessage(message);
  });

  // Process Button Click Events
  xapi.Event.UserInterface.Extensions.Panel.Clicked.on(async (event) => {
    if (event.PanelId === config.panelId) {
      if (config.logDebug) console.debug('Panel Opened... starting timer');
      setPanelTimeout();
    }
  });

  // Process Page Closed
  xapi.Event.UserInterface.Extensions.Event.PageClosed.on(async (event) => {
    if (event.PageId !== `${config.panelId}-message`) return;
    if (config.logDebug) console.debug('Panel Closed... clearing timer');
    clearTimeout(panelTimeout);
  });
}

// Generates the XML markup for message button rows.
function buildButtonsXml() {
  let rowsXml = '';

  for (let index = 0; index < messages.length; index += 2) {
    const left = messages[index];
    const right = messages[index + 1];
    const rowName = index === 0 ? 'Send message to' : '';

    rowsXml += `
      <Row>
        <Name>${rowName}</Name>
        <Widget>
          <WidgetId>${config.widgetPrefix}option${index + 1}</WidgetId>
          <Name>${left.panel}</Name>
          <Type>Button</Type>
          <Options>size=2</Options>
        </Widget>
        ${right ? `<Widget>
          <WidgetId>${config.widgetPrefix}option${index + 2}</WidgetId>
          <Name>${right.panel}</Name>
          <Type>Button</Type>
          <Options>size=2</Options>
        </Widget>` : `<Widget>
          <WidgetId>spacer</WidgetId>
          <Type>Spacer</Type>
          <Options>size=2</Options>
        </Widget>`}
      </Row>`;
  }

  return rowsXml;
}

// Creates and deploys the UI panel on the RoomScheduler Navigator.
async function createPanel() {
  if (config.logDebug) console.debug('Creating outside panel UI');
  const buttonsXml = buildButtonsXml();
  const panelXml = `
  <Extensions>
  <Version>1.11</Version>
  <Panel>
    <Order>1</Order>
    <PanelId>${config.panelId}</PanelId>
    <Origin>local</Origin>
    <Location>RoomScheduler</Location>
    <Icon>Microphone</Icon>
    <Color>#262626</Color>
    <Name>${config.panelName}</Name>
    <ActivityType>Custom</ActivityType>
    <Page>
      <Name>${config.pageName}</Name>${buttonsXml}
      <Row>
        <Name>Row</Name>
        <Widget>
          <WidgetId>widget_1</WidgetId>
          <Name>${config.pageFooter}</Name>
          <Type>Text</Type>
          <Options>size=4;fontSize=small;align=center</Options>
        </Widget>
      </Row>
      <PageId>${config.panelId}-message</PageId>
      <Options>hideRowNames=1</Options>
    </Page>
  </Panel>
  </Extensions>`;

  await xapi.Command.UserInterface.Extensions.Panel.Save({ PanelId: config.panelId }, panelXml);
}

// Validates that required Navigator hardware is connected.
async function validateNavigator() {
  if (config.logDebug) console.debug('Validating connected navigators');
  const navigators = await xapi.Status.Peripherals.ConnectedDevice.get();
  if (navigators.length === 0) {
    throw new Error('No Navigators detected!');
  }
  const scheduler = navigators.filter((i) => i.Type === 'RoomScheduler');
  if (scheduler.length === 0) {
    throw new Error('No RoomScheduler Navigators detected!');
  }
  return true;
}

// Initializes the Outside Message macro.
async function init() {
  try {
    console.info(`Outside Message Macro v${version}`);
    await validateNavigator();
    setupListener();
    await createPanel();
  } catch (error) {
    console.error(error.message ? error.message : error);
    xapi.Command.Macros.Macro.Deactivate({ Name: macroName });
    console.error(`Macro ${macroName} deactivated.`);
  }
}

// Removes the UI panel from the Navigator.
async function macroReset() {
  try {
    await xapi.Command.UserInterface.Extensions.Panel.Remove({ PanelId: config.panelId });
  } catch (error) {
    console.error('OutsideMessage: failed to remove panel', error);
  }
}

// Process Macro Save
xapi.Event.Macros.Macro.Saved.on((event) => {
  if (event.Name === macroName) {
    if (config.logDebug) console.debug('Reset Panel for Macro Reload');
    macroReset();
  }
});

// Process Macro Deactivated
xapi.Event.Macros.Macro.Deactivated.on((event) => {
  if (event.Name === macroName) {
    if (config.logDebug) console.debug('Remove Panel for Macro Deactivation');
    macroReset();
  }
});

// Process Macro Removed
xapi.Event.Macros.Macro.Removed.on((event) => {
  if (event.Name === macroName) {
    if (config.logDebug) console.debug('Remove Panel for Macro Deletion');
    macroReset();
  }
});

init();
