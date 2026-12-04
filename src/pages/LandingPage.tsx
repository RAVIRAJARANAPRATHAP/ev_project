import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  Compass,
  MapPin,
  Moon,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Zap,
} from 'lucide-react';
import { UserProfile } from '../types';
import { AppRoutePath } from '../utils/authValidation';

interface LandingPageProps {
  currentUser: UserProfile | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigateRoute: (route: AppRoutePath) => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/hero_ev_charging_station_1796030729716.jpg';

export const LandingPage: React.FC<LandingPageProps> = ({
  currentUser,
  theme,
  onToggleTheme,
  onNavigateRoute,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleFindChargersClick = () => {
    if (currentUser) {
      onNavigateRoute('/discover');
    } else {
      onNavigateRoute('/login');
    }
  };

  const handleGetStartedClick = () => {
    if (currentUser) {
      onNavigateRoute('/discover');
    } else {
      onNavigateRoute('/register');
    }
  };

  return (
    <div
      id="home"
      className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200"
    >
      {/* PUBLIC NAVBAR */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <Zap className="w-4 h-4" />
            </div>
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              Charge<span className="text-emerald-600 dark:text-emerald-400">Spot</span>
            </span>
          </button>

          {/* Navigation Links (Desktop / Tablet) */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
            aria-label="Landing Navigation"
          >
            <button
              type="button"
              onClick={() => scrollToSection('home')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              About
            </button>
          </nav>

          {/* Actions: Theme Toggle + Login + Get Started */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-lime-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={() => onNavigateRoute('/discover')}
                className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateRoute('/login')}
                  className="px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateRoute('/register')}
                  className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>

        {/* Mobile Section Links Strip */}
        <nav
          className="md:hidden flex items-center justify-between gap-2 py-2 border-t border-slate-100 dark:border-slate-900 text-xs font-medium text-slate-600 dark:text-slate-300 overflow-x-auto"
          aria-label="Mobile Landing Navigation"
        >
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className="px-2 py-1 rounded-md hover:text-emerald-600 dark:hover:text-emerald-400 whitespace-nowrap cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('features')}
            className="px-2 py-1 rounded-md hover:text-emerald-600 dark:hover:text-emerald-400 whitespace-nowrap cursor-pointer"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('how-it-works')}
            className="px-2 py-1 rounded-md hover:text-emerald-600 dark:hover:text-emerald-400 whitespace-nowrap cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('about')}
            className="px-2 py-1 rounded-md hover:text-emerald-600 dark:hover:text-emerald-400 whitespace-nowrap cursor-pointer"
          >
            About
          </button>
        </nav>
      </header>

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden py-10 sm:py-20 lg:py-24 px-4 sm:px-8 border-b border-slate-200/80 dark:border-slate-900">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-5 sm:space-y-6">
              <div className="text-xs font-semibold tracking-wide text-emerald-700 dark:text-lime-400">
                EV Charging Discovery · Slot Reservation · Instant QR Check-In
              </div>

              <h1
                className="text-3xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                Power Your Journey.{' '}
                <span className="text-emerald-600 dark:text-emerald-400">
                  Find Your Charge.
                </span>
              </h1>

              <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Discover nearby EV charging stations, check availability and reserve your
                charging slots — all in one place.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={handleFindChargersClick}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer whitespace-nowrap shadow-sm"
                >
                  <span>Find Charging Stations</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleGetStartedClick}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Get Started</span>
                </button>
              </div>

              {/* Clean unboxed technical capabilities line */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center gap-y-2 gap-x-3 text-xs text-slate-500 dark:text-slate-400">
                <span>CCS2 · Type 2 · CHAdeMO · GB/T</span>
                <span aria-hidden="true">·</span>
                <span>Google Maps Live Station Feed</span>
                <span aria-hidden="true">·</span>
                <span>Conflict-Free Slot Locking</span>
              </div>
            </div>

            {/* Right Visual Column */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 aspect-16/10 shadow-lg">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE_PATH}
                    alt="Modern electric vehicle connected to a DC fast charging station under an architectural glass canopy at twilight"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center p-8 text-center">
                    <Zap className="w-12 h-12 text-emerald-400 mb-3" />
                    <div className="text-base font-bold text-white">
                      ChargeSpot Fast Charging Network
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      DC Fast & AC Type 2 Station Discovery & Slot Booking
                    </div>
                  </div>
                )}

                {/* Measured bottom contrast scrim with real station capability specification */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-transparent p-5 sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-white">
                    <div>
                      <div className="text-xs font-medium text-lime-400">
                        Live EV Charging Architecture
                      </div>
                      <div className="text-sm sm:text-base font-bold mt-0.5">
                        DC Fast & AC Type 2 Bay Reservation
                      </div>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-300">
                      30 / 60 / 90 / 120 Min Slots · Instant QR Pass
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURE SECTIONS */}
        <section
          id="features"
          className="py-16 sm:py-24 px-4 sm:px-8 bg-white dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-900"
        >
          <div className="max-w-7xl mx-auto space-y-12">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Platform Capabilities
              </div>
              <h2
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Engineered for Effortless EV Charging Discovery and Slot Reservation
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
                Everything you need to locate compatible chargers, inspect bay tariffs, and
                lock in your charging window before you arrive.
              </p>
            </div>

            {/* Asymmetric Bento Grid of 5 Required Features */}
            <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
              {/* Feature 1: Discover Nearby Chargers */}
              <article className="md:col-span-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-4 hover:border-emerald-500/60 transition-colors">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Compass className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    01. Discover Nearby Chargers
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Automatically detect your device GPS coordinates or search any city and
                    corridor via Google Maps Places integration to locate EV charging stations
                    around you.
                  </p>
                </div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  Interactive Map & Split-List Discovery · One-Click Google Maps Directions
                </div>
              </article>

              {/* Feature 2: Real-Time Station Information */}
              <article className="md:col-span-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-4 hover:border-emerald-500/60 transition-colors">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <SlidersHorizontal className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    02. Real-Time Station Information
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Filter stations by connector standard (CCS2, Type 2, CHAdeMO, GB/T, Bharat
                    DC001/AC001), charging speed (DC Fast vs AC Slow), power output in kW, and
                    per-kWh tariff.
                  </p>
                </div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  Connector Compatibility · Power Output (kW) · Operating Hours
                </div>
              </article>

              {/* Feature 3: Easy Slot Booking */}
              <article className="md:col-span-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-emerald-500/60 transition-colors">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <CalendarCheck className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    03. Easy Slot Booking
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Choose your charger bay, date, start time, and duration (30, 60, 90, or 120
                    minutes) on an interactive slot grid with automatic double-booking prevention.
                  </p>
                </div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  Atomic Firestore Slot Locks
                </div>
              </article>

              {/* Feature 4: Secure QR Check-In */}
              <article className="md:col-span-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-emerald-500/60 transition-colors">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <QrCode className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    04. Secure QR Check-In
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Every confirmed reservation generates a unique digital QR check-in pass and
                    a downloadable `.ics` calendar file for your phone or dashboard.
                  </p>
                </div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  Instant Digital QR Pass & .ICS Export
                </div>
              </article>

              {/* Feature 5: Smart Charging Experience */}
              <article className="md:col-span-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-emerald-500/60 transition-colors">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Zap className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    05. Smart Charging Experience
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Preview estimated energy delivery (kWh) and transparent reservation costs
                    before confirming, and manage all active or past bookings from one dashboard.
                  </p>
                </div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  Upfront Energy & Tariff Calculation
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS SECTION */}
        <section
          id="how-it-works"
          className="py-16 sm:py-24 px-4 sm:px-8 border-b border-slate-200/80 dark:border-slate-900"
        >
          <div className="max-w-7xl mx-auto space-y-12">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Simple 5-Step Workflow
              </div>
              <h2
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                How ChargeSpot Works
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
                Go from account creation to a reserved EV charging bay in under a minute.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                {
                  step: '01',
                  title: 'Create your account',
                  description:
                    'Register with your email and password or sign in with Google in one click.',
                },
                {
                  step: '02',
                  title: 'Find a nearby charging station',
                  description:
                    'Allow GPS auto-detection or search any area on the interactive station map.',
                },
                {
                  step: '03',
                  title: 'Choose your charging slot',
                  description:
                    'Select your connector bay, date, start time, and charging duration.',
                },
                {
                  step: '04',
                  title: 'Confirm your booking',
                  description:
                    'Review transparent kWh and tariff estimates and lock in your time slot.',
                },
                {
                  step: '05',
                  title: 'Charge and go',
                  description:
                    'Navigate to the station and use your digital QR pass for smooth check-in.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="text-xs font-mono font-bold text-emerald-600 dark:text-lime-400">
                      Step {item.step}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* WHY CHOOSE CHARGESPOT SECTION */}
        <section
          id="about"
          className="py-16 sm:py-24 px-4 sm:px-8 bg-white dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-900"
        >
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Why Choose ChargeSpot?
              </div>
              <h2
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Built for Real-World EV Drivers and Network Administrators
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                ChargeSpot combines live Google Maps station discovery with Firebase
                authentication and conflict-free Firestore slot reservations so you never waste
                time waiting at an occupied charger.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Live Map & GPS Discovery</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Locate real EV charging stations around your current location or across any
                  city using Google Maps Places data and direct turn-by-turn navigation links.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <CalendarCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Zero Double-Booking</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Time slots are synchronized with Cloud Firestore so reserved bays are
                  immediately marked occupied across all connected users.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Role-Verified Security</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Protected by Firebase Authentication and strict Firestore security rules
                  separating EV driver bookings from administrator catalog controls.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <QrCode className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Instant QR & Calendar Passes</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Access your scannable QR booking pass anytime from My Bookings or export
                  your reservation directly to your calendar.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CTA SECTION */}
        <section className="py-16 sm:py-20 px-4 sm:px-8">
          <div className="max-w-5xl mx-auto rounded-3xl bg-slate-900 dark:bg-slate-900 border border-slate-800 p-8 sm:p-12 text-center space-y-6 text-white">
            <h2
              className="text-2xl sm:text-4xl font-extrabold tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Ready to Reserve Your Next EV Charging Slot?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
              Create your ChargeSpot account or sign in to explore nearby fast chargers and
              manage your digital QR booking passes.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={handleGetStartedClick}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
              >
                <span>Get Started Now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateRoute('/login')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-800 text-white transition-colors cursor-pointer"
              >
                <span>Sign In to Account</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* PROFESSIONAL FOOTER */}
      <footer className="border-t border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-950 py-10 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Zap className="w-3.5 h-3.5" />
            </div>
            <span className="font-bold text-sm text-slate-900 dark:text-white">
              Charge<span className="text-emerald-600 dark:text-emerald-400">Spot</span>
            </span>
            <span>·</span>
            <span>EV Charging Station Discovery & Slot Booking Platform</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => scrollToSection('home')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('/login')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('/register')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
            >
              Register
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
