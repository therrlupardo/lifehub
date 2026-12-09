import { AppController } from './app.controller';

describe('AppController', () => {
  it('reports the API as alive', () => {
    expect(new AppController().getHealth()).toEqual({ status: 'ok' });
  });
});
