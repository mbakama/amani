import 'package:go_router/go_router.dart';

import '../features/home/home_screen.dart';
import 'shell.dart';

GoRouter createRouter() {
  return GoRouter(
    initialLocation: '/accueil',
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) {
          return AppShell(navigationShell: navigationShell);
        },
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/accueil',
                builder: (context, state) => const HomeScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/evenements',
                builder: (context, state) => const PlaceholderScreen(
                  title: 'Événements',
                  message: 'Calendrier et lives — lot 4.',
                ),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/publier',
                builder: (context, state) => const PlaceholderScreen(
                  title: 'Publier',
                  message: 'Publication réservée aux artistes vérifiés — lot 4.',
                ),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/profil',
                builder: (context, state) => const PlaceholderScreen(
                  title: 'Profil',
                  message: 'Compte et profil — lot 3.',
                ),
              ),
            ],
          ),
        ],
      ),
    ],
  );
}
