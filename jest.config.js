// One time zone for every test run, set before any worker starts, so tests
// that depend on the viewer's zone (EP-2237's month headings) get the same
// result on every machine and in CI. US Eastern, west of UTC. Changing TZ
// inside a running worker instead crashed later test files.
process.env.TZ = 'America/New_York';

module.exports = {
  collectCoverageFrom: ['src/**/*.js', 'src/**/*.{ts,tsx}', '!**/*.fixture.js'],
  restoreMocks: true,
  setupFilesAfterEnv: [
    '<rootDir>/jest/setupAngularMocks.js',
    'angular',
    'angular-mocks',
    'jest-date-mock',
    '<rootDir>/jest/setup.js',
    'jest-canvas-mock',
  ],
  moduleNameMapper: {
    '^.+\\.(css|scss)$': '<rootDir>/__mocks__/styleMock.js',
    '^@okta/okta-auth-js$': '<rootDir>/__mocks__/oktaMock.js',
  },
  modulePaths: ['<rootDir>/src'],
  testEnvironment: 'jsdom',
  transform: {
    '^.+\\.[jt]sx?$': 'babel-jest',
    '^.+\\.html$': '<rootDir>/jest/htmlTransform.js',
  },
};
