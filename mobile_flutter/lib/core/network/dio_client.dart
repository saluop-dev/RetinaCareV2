import 'package:dio/dio.dart';
import 'package:retinacare_mobile/core/constants/api_constants.dart';
import 'package:retinacare_mobile/core/storage/secure_storage_service.dart';

class DioClient {
  late final Dio dio;
  final SecureStorageService _storage;
  final void Function() onSessionExpired;

  DioClient({
    required SecureStorageService storage,
    required this.onSessionExpired,
  }) : _storage = storage {
    dio = Dio(
      BaseOptions(
        baseUrl: ApiConstants.baseUrl,
        connectTimeout: ApiConstants.connectTimeout,
        receiveTimeout: ApiConstants.receiveTimeout,
        headers: {'Content-Type': 'application/json'},
      ),
    );

    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _storage.getAccessToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          await _storage.touchActivity();
          return handler.next(options);
        },
        onError: (error, handler) async {
          final statusCode = error.response?.statusCode;
          final errorCode = error.response?.data is Map ? error.response?.data['code'] : null;

          if (statusCode == 401 && errorCode == 'SESSION_REVOKED') {
            await _storage.clearTokens();
            onSessionExpired();
            return handler.next(error);
          }

          if (statusCode == 401 && error.requestOptions.extra['retried'] != true) {
            final refreshToken = await _storage.getRefreshToken();
            if (refreshToken != null && refreshToken.isNotEmpty) {
              try {
                final refreshDio = Dio(BaseOptions(baseUrl: ApiConstants.baseUrl));
                final res = await refreshDio.post(
                  ApiConstants.refresh,
                  options: Options(headers: {'Authorization': 'Bearer $refreshToken'}),
                );
                final newAccess = res.data['access_token'] as String;
                await _storage.saveTokens(accessToken: newAccess, refreshToken: refreshToken);
                final retryOpts = error.requestOptions;
                retryOpts.extra['retried'] = true;
                retryOpts.headers['Authorization'] = 'Bearer $newAccess';
                final cloned = await dio.fetch(retryOpts);
                return handler.resolve(cloned);
              } catch (_) {
                await _storage.clearTokens();
                onSessionExpired();
              }
            } else {
              onSessionExpired();
            }
          }
          return handler.next(error);
        },
      ),
    );
  }
}
