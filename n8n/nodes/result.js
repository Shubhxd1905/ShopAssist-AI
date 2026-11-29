const { statusCode, body } = $input.first().json;
if (Number.isInteger(statusCode) && body && typeof body === 'object') {
  return [{ json: { statusCode, body } }];
}
return [{ json: {
  statusCode: 503,
  body: { error: 'Chat support is temporarily unavailable. Please try again.' },
} }];
