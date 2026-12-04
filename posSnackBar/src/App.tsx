import React from 'react';
import { ToastContainer } from './components/Toast';
import { POSProvider, usePOS } from './context/POSContext';
import { SCREEN_REGISTRY } from './navigation/screens';

const POSWorkspace: React.FC = () => {
  const { activeScreen, hasScreenAccess, allowedScreens, currentOperator } = usePOS();

  if (activeScreen === 'login') {
    const LoginScreen = SCREEN_REGISTRY.login.component;
    return (
      <>
        <LoginScreen />
        <ToastContainer />
      </>
    );
  }

  const fallbackScreen = hasScreenAccess(currentOperator.defaultScreen)
    ? currentOperator.defaultScreen
    : allowedScreens[0] || 'mesas';
  const effectiveScreen = hasScreenAccess(activeScreen) ? activeScreen : fallbackScreen;
  const Screen = SCREEN_REGISTRY[effectiveScreen].component;

  return (
    <div className="h-dvh w-screen bg-pos-wallpaper p-2.5 md:p-3.5 flex overflow-hidden">
      <main className="flex-1 min-w-0 h-full flex overflow-hidden">
        <Screen />
      </main>
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <POSProvider>
      <POSWorkspace />
    </POSProvider>
  );
}
