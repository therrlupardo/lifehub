import { Logger } from '@nestjs/common';

// Keep unit-test output pristine — application logs are exercised at runtime,
// not asserted here.
Logger.overrideLogger(false);
