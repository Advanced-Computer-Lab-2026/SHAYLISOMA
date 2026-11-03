import assert from 'node:assert/strict';
import test from 'node:test';
import { CalendarConnection } from './CalendarConnection.js';
import { NotificationDelivery } from './NotificationDelivery.js';

test('REQ-116 calendar secrets are excluded from JSON and ordinary queries', async () => {
  const connection = new CalendarConnection({
    student: '000000000000000000000001',
    encryptedTokens: 'ciphertext',
    stateHash: 'state',
    browserHash: 'browser',
  });
  const json = connection.toJSON();
  for (const field of ['encryptedTokens', 'stateHash', 'browserHash']) {
    assert.equal(json[field], undefined);
    assert.equal(CalendarConnection.schema.path(field).options.select, false);
  }
  await connection.validate();
});

test('REQ-117–121 receipts deduplicate by event, recipient and channel and validate delivery state', async () => {
  const indexes = NotificationDelivery.schema.indexes();
  assert.ok(
    indexes.some(
      ([fields, options]) =>
        fields.eventKey === 1 && fields.recipient === 1 && fields.channel === 1 && options.unique,
    ),
  );
  const delivery = new NotificationDelivery({
    eventKey: 'event:1',
    recipient: '000000000000000000000001',
    channel: 'IN_APP',
    eventType: 'ADVISOR_ASSIGNED',
    payload: { title: 'Assigned' },
  });
  await delivery.validate();
  delivery.channel = 'SMS';
  await assert.rejects(delivery.validate(), /channel/);
});
