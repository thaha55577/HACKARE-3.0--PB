import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import teamsData from '@/data/teams.json';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import acmLogo from '@/assets/acm-logo.png';
import { v4 as uuidv4 } from 'uuid';

// Store extra teams (randomly generated) in session for demo
const getRandomTeams = () => JSON.parse(sessionStorage.getItem('randomTeams') || '{}');
const setRandomTeams = (obj: any) => sessionStorage.setItem('randomTeams', JSON.stringify(obj));

const ADMIN_CREDENTIALS = {
  username: '99230040469',
  password: 'Thaha@555',
};

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Admin login stays the same
      if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
        localStorage.setItem('userRole', 'admin');
        localStorage.setItem('username', username);
        toast.success('Welcome, Admin!');
        navigate('/admin');
        return;
      }

      // Team login
      // Normalize search (by team name, team number, or email!)
      const normalize = (s: string) => s.replace(/\s+/g, '').toLowerCase();
      const randomTeams = getRandomTeams();

      let foundEntry: any = null;
      let source: 'csv'|'random' = 'csv';
      let teamKey = Object.keys(teamsData).find(
        key => {
          const t = teamsData[key];
          // team name, number, OR email (all normalized)
          return (
            normalize(username) === normalize(t.teamName) ||
            normalize(username) === normalize(t.teamNumber) ||
            normalize(username) === normalize(t.email)
          );
        }
      );
      if (teamKey) {
        foundEntry = teamsData[teamKey];
      } else {
        // try in random teams session
        teamKey = Object.keys(randomTeams).find(
          key => {
            const t = randomTeams[key];
            return (
              normalize(username) === normalize(t.teamName) ||
              normalize(username) === normalize(t.teamNumber) ||
              normalize(username) === normalize(t.email)
            );
          }
        );
        if (teamKey) {
          foundEntry = randomTeams[teamKey];
          source = 'random';
        }
      }

      if (!foundEntry) {
        // Not found, generate random
        const newTeamNumber = uuidv4().slice(0, 8); // short unique
        const newTeam = {
          teamNumber: newTeamNumber,
          teamName: username,
          email: `${normalize(username)}@hackare.team`,
          password: `Hackare@${newTeamNumber}`,
        };
        randomTeams[newTeamNumber] = newTeam;
        setRandomTeams(randomTeams);
        foundEntry = newTeam;
        source = 'random';
        toast.info('Random credentials generated, shown to Admin');
      }

      // Now check password
      if (password !== `Hackare@${foundEntry.teamNumber}`) {
        toast.error('Incorrect password. The password format is Hackare@<team_number>');
        setLoading(false);
        return;
      }

      localStorage.setItem('userRole', 'team');
      localStorage.setItem('teamName', foundEntry.teamName);
      localStorage.setItem('teamNumber', foundEntry.teamNumber);
      localStorage.setItem('teamEmail', foundEntry.email);
      if (source === 'random') localStorage.setItem('teamSource', 'random');
      else localStorage.setItem('teamSource', 'csv');

      toast.success(`Welcome, ${foundEntry.teamName}!`);
      navigate('/participant');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="glass-card rounded-2xl p-8 animate-fade-in">
          <div className="flex flex-col items-center mb-8">
            <img src={acmLogo} alt="ACM KARE" className="w-24 h-24 mb-4" />
            <h1 className="text-3xl font-bold text-center glow-text mb-2">
              HACKARE-3.0
            </h1>
            <p className="text-muted-foreground text-center">
              Problem Statement Selection Portal
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="username">Email or Team Name</Label>
              <Input
                id="username"
                type="text"
                placeholder="Enter your team email or team name "
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="glass-card"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="glass-card"
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
              disabled={loading}
            >
              {loading ? 'Logging in...' : 'Login'}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            <p>ACM KARE</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
