// Public surface for screens composing the existing demo app shell.
export { HomePanel, type HomePanelState } from './components/home-panel';
export { Brand, Avatar, AmbientBackground, SearchBar, Greeting, NotificationButton } from './components/home-primitives';
export { BottomNavigation, Sidebar } from './components/navigation';
export { ServiceGrid } from './components/service-grid';
export { promotions, services, type NavigationId, type Promotion, type Service } from './model/catalog';
export { filterHomeItems, getHomeLayout } from './model/layout';
