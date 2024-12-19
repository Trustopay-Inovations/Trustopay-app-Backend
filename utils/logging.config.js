// Disable console.logs in production
// console.log,console.debug,console.error,console.warn,console.info,console.table,console.assert will work fine
const loggingConfig = () =>
  process.env.NODE_ENV === "PRODUCTION"
    ? (console.log = console.debug = () => {})
    : undefined;
module.exports = loggingConfig;
