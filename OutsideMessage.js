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

import xapi from 'xapi';

const config = {
  // Outside Panel Settings
  panelName: 'Room Message',
  pageName: 'Send Room Message',
  pageFooter: 'Selected message appears on the room display.',
  // Inside Message Settings
  alertDuration: 10,
  alertText: 'Message from Outside',
  playTone: true,
  // Reply Settings
  enableReplies: true,
  replyPromptText: 'Reply to the person outside?',
  replyAlertDuration: 10,
  replyAlertText: 'Reply from the room',
  replyFeedbackId: 'om-reply',
  // Parameters
  panelId: 'outsideMessage',
  widgetPrefix: 'om-',
  cooldown: 3, // seconds
  timeoutPanel: 20, // seconds
  logDebug: true,
};

const messages = [
  'Could you please step outside?',
  'I have this room booked',
  'How much longer do you need?',
  'There is someone waiting outside',
];

const replies = [
  'I will step out shortly',
  'Give us 2 minutes',
  'Room is occupied',
  'Please book another room',
];

// ----- EDIT BELOW THIS LINE AT OWN RISK ----- //

const version = '0.0.3';

const macroName = _main_macro_name();
const xapiPromptOptionLimit = 5;

let lastMessageSentAt = 0;
let panelTimeout;

function validateOptionCount(name, options) {
  if (options.length > xapiPromptOptionLimit) {
    throw new Error(`OutsideMessage: ${name} supports no more than ${xapiPromptOptionLimit} options because of the xAPI prompt dialog limit`);
  }
}

function getOptionFromId(options, optionId) {
  const optionIndex = Number(optionId) - 1;

  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= options.length) {
    return null;
  }

  return options[optionIndex];
}

async function promptForReply(message) {
  if (!config.enableReplies) {
    return;
  }

  const replyOptions = replies.reduce((acc, reply, index) => {
    acc[`Option.${index + 1}`] = reply;
    return acc;
  }, {});

  try {
    await xapi.Command.UserInterface.Message.Prompt.Display({
      ...replyOptions,
      Duration: config.replyAlertDuration,
      Target: 'Controller',
      FeedbackId: config.replyFeedbackId,
      Text: config.replyPromptText,
      Title: message,
    });
  } catch (error) {
    console.error('OutsideMessage: failed to show reply prompt', error);
  }
}

async function sendReply(reply) {
  try {
    await xapi.Command.UserInterface.Message.Alert.Display({
      Duration: config.replyAlertDuration,
      Target: 'RoomScheduler',
      Text: config.replyAlertText,
      Title: reply,
    });
  } catch (error) {
    console.error('OutsideMessage: failed to send reply', error);
  }
}

// Sets or resets the panel auto-close timeout.
function setPanelTimeout() {
  clearTimeout(panelTimeout);
  panelTimeout = setTimeout(() => {
    if (config.logDebug) {
      console.debug('Panel Timeout.. closing');
    }
    xapi.Command.UserInterface.Extensions.Panel.Close({ Target: 'RoomScheduler' });
  }, config.timeoutPanel * 1000);
}

// Sends a message from the outside Navigator to the inside room display.
async function sendMessage(message) {
  try {
    if (config.logDebug) {
      console.debug('Sending message to Inside Display');
    }
    await xapi.Command.UserInterface.Message.Alert.Display({
      Duration: config.alertDuration,
      Target: 'OSD',
      Text: config.alertText,
      Title: message,
    });
    await promptForReply(message);
    await xapi.Command.UserInterface.Extensions.Panel.Close({ Target: 'RoomScheduler' });
    if (config.playTone) {
      await xapi.Command.Audio.Sound.Play({ Loop: 'Off', Sound: 'Announcement' });
    }
  } catch (error) {
    console.error('OutsideMessage: failed to send message', error);
  }
}

// Initializes event listeners for panel interactions.
function setupListeners() {
  if (config.logDebug) {
    console.debug('Setup Widget Action listener');
  }

  xapi.Event.UserInterface.Extensions.Widget.Action.on(async (event) => {
    if (event.Type !== 'pressed') {
      return;
    }

    const optionPrefix = `${config.widgetPrefix}option`;
    if (!event.WidgetId || !event.WidgetId.startsWith(optionPrefix)) {
      return;
    }

    const message = getOptionFromId(messages, event.WidgetId.slice(optionPrefix.length));
    if (!message) {
      return;
    }

    const now = Date.now();
    if (now - lastMessageSentAt < config.cooldown * 1000) {
      if (config.logDebug) {
        console.debug('OutsideMessage: cooldown active, message ignored');
      }
      return;
    }

    lastMessageSentAt = now;
    await sendMessage(message);
  });

  xapi.Event.UserInterface.Message.Prompt.Response.on(async (event) => {
    if (event.FeedbackId !== config.replyFeedbackId) {
      return;
    }

    const reply = getOptionFromId(replies, event.OptionId);
    if (!reply) {
      if (config.logDebug) {
        console.debug('OutsideMessage: unknown reply option ignored');
      }
      return;
    }

    await sendReply(reply);
  });

  // Process Button Click Events
  xapi.Event.UserInterface.Extensions.Panel.Clicked.on(async (event) => {
    if (event.PanelId === config.panelId) {
      if (config.logDebug) {
        console.debug('Panel Opened... starting timer');
      }
      setPanelTimeout();
    }
  });

  // Process Page Closed
  xapi.Event.UserInterface.Extensions.Event.PageClosed.on(async (event) => {
    if (event.PageId !== `${config.panelId}-message`) {
      return;
    }
    if (config.logDebug) {
      console.debug('Panel Closed... clearing timer');
    }
    clearTimeout(panelTimeout);
  });
}

// Generates the XML markup for message button rows.
function buildButtonsXml() {
  return messages.map((message, index) => {
    const rowName = index === 0 ? 'Send message to' : '';

    return `
      <Row>
        <Name>${rowName}</Name>
        <Widget>
          <WidgetId>${config.widgetPrefix}option${index + 1}</WidgetId>
          <Name>${message}</Name>
          <Type>Button</Type>
          <Options>size=4</Options>
        </Widget>
      </Row>`;
  }).join('');
}

// Creates and deploys the UI panel on the RoomScheduler Navigator.
async function createPanel() {
  if (config.logDebug) {
    console.debug('Creating outside panel UI');
  }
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

// Initializes the Outside Message macro.
async function init() {
  try {
    console.info(`Outside Message Macro v${version}`);
    validateOptionCount('messages', messages);
    validateOptionCount('replies', replies);
    setupListeners();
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
    if (config.logDebug) {
      console.debug('Reset Panel for Macro Reload');
    }
    macroReset();
  }
});

// Process Macro Deactivated
xapi.Event.Macros.Macro.Deactivated.on((event) => {
  if (event.Name === macroName) {
    if (config.logDebug) {
      console.debug('Remove Panel for Macro Deactivation');
    }
    macroReset();
  }
});

// Process Macro Removed
xapi.Event.Macros.Macro.Removed.on((event) => {
  if (event.Name === macroName) {
    if (config.logDebug) {
      console.debug('Remove Panel for Macro Deletion');
    }
    macroReset();
  }
});

init();
