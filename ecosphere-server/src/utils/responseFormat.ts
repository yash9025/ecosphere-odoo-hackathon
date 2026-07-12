export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export const successResponse = <T>(data: T): ApiResponse<T> => {
  return {
    success: true,
    data,
  };
};

export const errorResponse = (error: string): ApiResponse => {
  return {
    success: false,
    error,
  };
};
