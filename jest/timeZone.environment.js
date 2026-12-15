import JsdomEnvironment from 'jest-environment-jsdom';

// Runs one spec file in the time zone named on its `@time-zone` docblock line,
// so month headings can be checked for viewers outside UTC (EP-2237,
// criterion 3). Setting process.env.TZ inside a test does nothing, since Jest
// gives each test file its own copy of process.env. This sets the worker's
// real one before the file runs and puts it back after.
export default class TimeZoneEnvironment extends JsdomEnvironment {
  constructor(config, context) {
    super(config, context);
    this.timeZone = context.docblockPragmas['time-zone'];
    if (!this.timeZone || typeof this.timeZone !== 'string') {
      throw new Error(
        `${context.testPath} needs one @time-zone line in its docblock`,
      );
    }
  }

  async setup() {
    this.savedTimeZone = process.env.TZ;
    process.env.TZ = this.timeZone;
    await super.setup();
  }

  async teardown() {
    if (this.savedTimeZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = this.savedTimeZone;
    }
    await super.teardown();
  }
}
