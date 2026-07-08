import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const macroSource = readFileSync(new URL('../OutsideMessage.js', import.meta.url), 'utf8');

function createCallRecorder() {
  return {
    alertDisplay: [],
    macroDeactivate: [],
    panelClose: [],
    panelRemove: [],
    panelSave: [],
    promptDisplay: [],
    soundPlay: [],
  };
}

function record(calls, name) {
  return async (...args) => {
    calls[name].push(args);
  };
}

function createEventHandlers() {
  return {
    macroDeactivated: [],
    macroRemoved: [],
    macroSaved: [],
    pageClosed: [],
    panelClicked: [],
    promptResponse: [],
    widgetAction: [],
  };
}

function eventRegistrar(handlers, name) {
  return {
    on(handler) {
      handlers[name].push(handler);
    },
  };
}

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function createXapiMock(calls, handlers) {
  return {
    Command: {
      Audio: {
        Sound: {
          Play: record(calls, 'soundPlay'),
        },
      },
      Macros: {
        Macro: {
          Deactivate: record(calls, 'macroDeactivate'),
        },
      },
      UserInterface: {
        Extensions: {
          Panel: {
            Close: record(calls, 'panelClose'),
            Remove: record(calls, 'panelRemove'),
            Save: record(calls, 'panelSave'),
          },
        },
        Message: {
          Alert: {
            Display: record(calls, 'alertDisplay'),
          },
          Prompt: {
            Display: record(calls, 'promptDisplay'),
          },
        },
      },
    },
    Event: {
      Macros: {
        Macro: {
          Deactivated: eventRegistrar(handlers, 'macroDeactivated'),
          Removed: eventRegistrar(handlers, 'macroRemoved'),
          Saved: eventRegistrar(handlers, 'macroSaved'),
        },
      },
      UserInterface: {
        Extensions: {
          Event: {
            PageClosed: eventRegistrar(handlers, 'pageClosed'),
          },
          Panel: {
            Clicked: eventRegistrar(handlers, 'panelClicked'),
          },
          Widget: {
            Action: eventRegistrar(handlers, 'widgetAction'),
          },
        },
        Message: {
          Prompt: {
            Response: eventRegistrar(handlers, 'promptResponse'),
          },
        },
      },
    },
  };
}

async function flushAsyncWork() {
  await Promise.resolve();
  await Promise.resolve();
}

async function loadMacro({ now = 1_000_000, transformSource = (source) => source } = {}) {
  const calls = createCallRecorder();
  const handlers = createEventHandlers();
  const timers = [];
  const logs = {
    debug: [],
    error: [],
    info: [],
  };
  const runnableSource = transformSource(macroSource)
    .replace("import xapi from 'xapi';", 'const xapi = globalThis.__xapi;');

  const context = {
    __xapi: createXapiMock(calls, handlers),
    _main_macro_name: () => 'OutsideMessage',
    clearTimeout: (timer) => {
      if (timer) {
        timer.cleared = true;
      }
    },
    console: {
      debug: (...args) => logs.debug.push(args),
      error: (...args) => logs.error.push(args),
      info: (...args) => logs.info.push(args),
    },
    Date: {
      now: () => now,
    },
    globalThis: {},
    setTimeout: (handler, delay) => {
      const timer = { cleared: false, delay, handler };
      timers.push(timer);
      return timer;
    },
  };
  context.globalThis = context;

  vm.runInNewContext(runnableSource, context, { filename: 'OutsideMessage.js' });
  await flushAsyncWork();

  return {
    calls,
    handlers,
    logs,
    timers,
  };
}

test('loads the macro, registers handlers, and saves the RoomScheduler panel', async () => {
  const { calls, handlers } = await loadMacro();

  assert.equal(calls.panelSave.length, 1);
  assert.equal(handlers.widgetAction.length, 1);
  assert.equal(handlers.promptResponse.length, 1);
  assert.equal(handlers.panelClicked.length, 1);
  assert.equal(handlers.pageClosed.length, 1);
  assert.equal(handlers.macroSaved.length, 1);
  assert.equal(handlers.macroDeactivated.length, 1);
  assert.equal(handlers.macroRemoved.length, 1);

  const [panelParams, panelXml] = calls.panelSave[0];
  assert.deepEqual(plain(panelParams), { PanelId: 'outsideMessage' });
  assert.match(panelXml, /<Name>Room Message<\/Name>/);
  assert.match(panelXml, /<Name>Send Room Message<\/Name>/);
  assert.match(panelXml, /<Name>Selected message appears on the room display\.<\/Name>/);
  assert.match(panelXml, /<WidgetId>om-option1<\/WidgetId>[\s\S]*<Name>Could you please step outside\?<\/Name>[\s\S]*<Options>size=4<\/Options>/);
  assert.match(panelXml, /<WidgetId>om-option4<\/WidgetId>[\s\S]*<Name>There is someone waiting outside<\/Name>[\s\S]*<Options>size=4<\/Options>/);
  assert.doesNotMatch(panelXml, /<Options>size=2<\/Options>/);
});

test('sends a selected outside message to the OSD and prompts the Controller for a reply', async () => {
  const { calls, handlers } = await loadMacro({ now: 1_234_567 });

  await handlers.widgetAction[0]({ Type: 'pressed', WidgetId: 'om-option2' });

  assert.deepEqual(plain(calls.alertDisplay[0][0]), {
    Duration: 10,
    Target: 'OSD',
    Text: 'Message from Outside',
    Title: 'I have this room booked',
  });
  assert.deepEqual(plain(calls.promptDisplay[0][0]), {
    'Option.1': 'I will step out shortly',
    'Option.2': 'Give us 2 minutes',
    'Option.3': 'Room is occupied',
    'Option.4': 'Please book another room',
    Duration: 10,
    Target: 'Controller',
    FeedbackId: 'om-reply',
    Text: 'Reply to the person outside?',
    Title: 'I have this room booked',
  });
  assert.deepEqual(plain(calls.panelClose[0][0]), { Target: 'RoomScheduler' });
  assert.deepEqual(plain(calls.soundPlay[0][0]), { Loop: 'Off', Sound: 'Announcement' });
});

test('ignores non-press and unknown widget events', async () => {
  const { calls, handlers } = await loadMacro();

  await handlers.widgetAction[0]({ Type: 'released', WidgetId: 'om-option1' });
  await handlers.widgetAction[0]({ Type: 'pressed', WidgetId: 'unknown' });

  assert.equal(calls.alertDisplay.length, 0);
  assert.equal(calls.promptDisplay.length, 0);
  assert.equal(calls.panelClose.length, 0);
});

test('builds reply prompt options only from configured replies', async () => {
  const { calls, handlers } = await loadMacro({
    transformSource(source) {
      return source.replace(
        /const replies = \[[\s\S]*?\];\n\n\/\/ ----- EDIT/,
        `const replies = [
  'I will step out shortly',
  'Please book another room',
];

// ----- EDIT`,
      );
    },
  });

  await handlers.widgetAction[0]({ Type: 'pressed', WidgetId: 'om-option1' });

  assert.deepEqual(plain(calls.promptDisplay[0][0]), {
    'Option.1': 'I will step out shortly',
    'Option.2': 'Please book another room',
    Duration: 10,
    Target: 'Controller',
    FeedbackId: 'om-reply',
    Text: 'Reply to the person outside?',
    Title: 'Could you please step outside?',
  });
});

test('sends configured Controller replies back to the RoomScheduler and ignores foreign response IDs', async () => {
  const { calls, handlers } = await loadMacro({ now: 2_000_000 });

  await handlers.widgetAction[0]({ Type: 'pressed', WidgetId: 'om-option1' });
  await handlers.promptResponse[0]({ FeedbackId: 'om-reply', OptionId: '2' });
  await handlers.promptResponse[0]({ FeedbackId: 'om-reply', OptionId: '3' });
  await handlers.promptResponse[0]({ FeedbackId: 'other-macro', OptionId: '1' });

  assert.deepEqual(plain(calls.alertDisplay[1][0]), {
    Duration: 10,
    Target: 'RoomScheduler',
    Text: 'Reply from the room',
    Title: 'Give us 2 minutes',
  });
  assert.deepEqual(plain(calls.alertDisplay[2][0]), {
    Duration: 10,
    Target: 'RoomScheduler',
    Text: 'Reply from the room',
    Title: 'Room is occupied',
  });
  assert.equal(calls.alertDisplay.length, 3);
});

test('rejects configurations with more than five outside message options', async () => {
  const { calls, handlers, logs } = await loadMacro({
    transformSource(source) {
      return source.replace(
        /const messages = \[[\s\S]*?\];\n\nconst replies = /,
        `const messages = [
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
];

const replies = `,
      );
    },
  });

  assert.equal(calls.panelSave.length, 0);
  assert.equal(handlers.widgetAction.length, 0);
  assert.deepEqual(plain(calls.macroDeactivate[0][0]), { Name: 'OutsideMessage' });
  assert.match(
    logs.error[0][0],
    /OutsideMessage: messages supports no more than 5 options because of the xAPI prompt dialog limit/,
  );
});

test('rejects configurations with more than five reply options', async () => {
  const { calls, handlers, logs } = await loadMacro({
    transformSource(source) {
      return source.replace(
        /const replies = \[[\s\S]*?\];\n\n\/\/ ----- EDIT/,
        `const replies = [
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
];

// ----- EDIT`,
      );
    },
  });

  assert.equal(calls.panelSave.length, 0);
  assert.equal(handlers.widgetAction.length, 0);
  assert.deepEqual(plain(calls.macroDeactivate[0][0]), { Name: 'OutsideMessage' });
  assert.match(
    logs.error[0][0],
    /OutsideMessage: replies supports no more than 5 options because of the xAPI prompt dialog limit/,
  );
});

test('removes the panel when the macro is saved, deactivated, or removed', async () => {
  const { calls, handlers } = await loadMacro();

  handlers.macroSaved[0]({ Name: 'OtherMacro' });
  handlers.macroSaved[0]({ Name: 'OutsideMessage' });
  handlers.macroDeactivated[0]({ Name: 'OutsideMessage' });
  handlers.macroRemoved[0]({ Name: 'OutsideMessage' });
  await flushAsyncWork();

  assert.deepEqual(plain(calls.panelRemove), [
    [{ PanelId: 'outsideMessage' }],
    [{ PanelId: 'outsideMessage' }],
    [{ PanelId: 'outsideMessage' }],
  ]);
});
