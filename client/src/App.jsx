import { Routes, Route } from 'react-router-dom';
import SwipeNav from './components/SwipeNav';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import Profile from './pages/Profile';
import ProfilePosts from './pages/ProfilePosts';
import Reels from './pages/Reels';
import PostPage from './pages/Post';
import Challenge from './pages/Challenge';
import ChallengeDetail from './pages/ChallengeDetail';
import Notifications from './pages/Notifications';
import Messages from './pages/Messages';
import Chat from './pages/Chat';
import Search from './pages/Search';
import Settings from './pages/Settings';

export default function App() {
  return (
    <>
      <SwipeNav />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/u/:username" element={<Profile />} />
        <Route path="/u/:username/posts" element={<ProfilePosts />} />
        <Route path="/reels" element={<Reels />} />
        <Route path="/p/:id" element={<PostPage />} />
        <Route path="/challenge" element={<Challenge />} />
        <Route path="/challenge/:id" element={<ChallengeDetail />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/messages/:username" element={<Chat />} />
        <Route path="/search" element={<Search />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </>
  );
}