import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../features/home/home_controller.dart';
import '../features/home/works_repository.dart';
import 'config.dart';
import 'router.dart';
import 'theme.dart';

class AmaniApp extends StatefulWidget {
  const AmaniApp({super.key, this.apiClient});

  final ApiClient? apiClient;

  @override
  State<AmaniApp> createState() => _AmaniAppState();
}

class _AmaniAppState extends State<AmaniApp> {
  late final ApiClient _api;
  late final WorksRepository _worksRepo;
  late final HomeController _homeController;
  late final _router = createRouter();
  var _ownsClient = false;

  @override
  void initState() {
    super.initState();
    if (widget.apiClient != null) {
      _api = widget.apiClient!;
    } else {
      _api = ApiClient(baseUrl: AppConfig.apiBaseUrl);
      _ownsClient = true;
    }
    _worksRepo = WorksRepository(_api);
    _homeController = HomeController(_worksRepo);
  }

  @override
  void dispose() {
    _homeController.dispose();
    if (_ownsClient) _api.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        Provider<ApiClient>.value(value: _api),
        Provider<WorksRepository>.value(value: _worksRepo),
        ChangeNotifierProvider<HomeController>.value(value: _homeController),
      ],
      child: MaterialApp.router(
        title: 'Amani',
        debugShowCheckedModeBanner: false,
        theme: buildAmaniTheme(),
        routerConfig: _router,
      ),
    );
  }
}
