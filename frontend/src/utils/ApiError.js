/** The single error shape the UI receives from any failed API call. */
export class ApiError extends Error {
  constructor({ message, status, code, details }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static from(error) {
    const { response } = error;
    if (!response) {
      return new ApiError({ message: 'Unable to reach the server', code: 'NETWORK_ERROR' });
    }
    return new ApiError({
      message: response.data?.message ?? 'Something went wrong',
      status: response.status,
      code: response.data?.code ?? 'UNKNOWN_ERROR',
      details: response.data?.details,
    });
  }
}
