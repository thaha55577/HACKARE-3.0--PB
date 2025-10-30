import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ref, onValue, runTransaction } from 'firebase/database';
import { database } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { LogOut, CheckCircle2, Lock } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface Problem {
  id: string;
  title: string;
  description: string;
  selectedBy: string[];
}

// Utility to get and set local team selections
function getLocalSelections() {
  try {
    return JSON.parse(localStorage.getItem('localTeamSelections') || '{}');
  } catch { return {}; }
}
function setLocalSelections(obj) {
  localStorage.setItem('localTeamSelections', JSON.stringify(obj));
}

const ParticipantDashboard = () => {
  const navigate = useNavigate();
  const [problems, setProblems] = useState<Problem[]>([]);
  const [selectedProblem, setSelectedProblem] = useState<string | null>(null);
  const [teamName, setTeamName] = useState('');
  const [teamNumber, setTeamNumber] = useState('');
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [pendingProblemId, setPendingProblemId] = useState<string | null>(null);

  useEffect(() => {
    const userRole = localStorage.getItem('userRole');
    const storedTeamName = localStorage.getItem('teamName');
    if (userRole !== 'team' || !storedTeamName) {
      navigate('/login');
      return;
    }
    setTeamName(storedTeamName);

    // Get team number and selected problem from database
    const teamRef = ref(database, `teams`);
    onValue(teamRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const team = Object.values(data).find(
          (t: any) => t.teamName === storedTeamName
        ) as any;
        if (team) {
          setTeamNumber(team.teamNumber);
          // Always set selectedProblem from DB, even after re-login
          if (team.selectedProblem) {
            setSelectedProblem(team.selectedProblem);
          } else {
            setSelectedProblem(null);
          }
        } else {
          setSelectedProblem(null);
        }
      } else {
        setSelectedProblem(null);
      }
    });

    // Listen to problems
    const problemsRef = ref(database, 'problems');
    onValue(problemsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const problemsList = Object.values(data) as Problem[];
        setProblems(problemsList);
      }
    });

    // AFTER Firebase, fallback to localStorage if needed
    if (selectedProblem == null && teamNumber) {
      const ls = getLocalSelections();
      if (ls[teamNumber]) {
        setSelectedProblem(ls[teamNumber]);
      }
    }
  }, [navigate, selectedProblem, teamNumber]);

  const handleSelectProblem = (problemId: string) => {
    // Check if this team is in selectedBy for any problem
    const alreadySelected = problems.some(p => Array.isArray(p.selectedBy) && p.selectedBy.includes(teamName));
    if (selectedProblem || alreadySelected) {
      toast.error('You have already selected a problem. You cannot change your selection.');
      return;
    }
    setPendingProblemId(problemId);
    setConfirmDialogOpen(true);
  };

  const confirmSelection = async () => {
    if (!pendingProblemId) return;
    let syncSucceeded = false;
    try {
      const problemRef = ref(database, `problems/${pendingProblemId}`);
      // Try to atomically add this team to the problem's selectedBy list
      const transactionResult = await runTransaction(problemRef, (problem) => {
        if (!problem) return problem;

        // normalize selectedBy to an array
        if (!problem.selectedBy) {
          problem.selectedBy = [];
        }

        // make sure it's an array (handle older object shapes)
        if (!Array.isArray(problem.selectedBy)) {
          // if it's an object map, convert to array of values
          problem.selectedBy = Object.values(problem.selectedBy as any);
        }

        // If already full, abort the transaction by returning undefined
        if ((problem.selectedBy as string[]).length >= 3) {
          return; // abort
        }

        // Avoid duplicate entries for the same team
        if (!(problem.selectedBy as string[]).includes(teamName)) {
          (problem.selectedBy as string[]).push(teamName);
        }

        return problem;
      });

      // runTransaction returns a result object - check if commit happened
      // (the SDK returns an object with .committed and .snapshot)
      // If the transaction did not commit, the problem was full or update aborted.
      if (!transactionResult || !(transactionResult as any).committed) {
        toast.error('This problem has reached its limit (3 teams)...');
        setConfirmDialogOpen(false);
        setPendingProblemId(null);
        return;
      }

      // Only after the problem transaction committed do we update the team record
      const teamRef = ref(database, `teams/${teamNumber}`);
      await runTransaction(teamRef, (team) => {
        if (team) {
          team.selectedProblem = pendingProblemId;
        }
        return team;
      });
      // If succeeded:
      syncSucceeded = true;
    } catch (error) {
      syncSucceeded = false;
      // proceed to local fallback anyway
    }
    // In ALL cases, write to LOCAL
    const ls = getLocalSelections();
    ls[teamNumber] = pendingProblemId;
    setLocalSelections(ls);
    setSelectedProblem(pendingProblemId);
    toast.success('Problem selected locally!');
    setConfirmDialogOpen(false);
    setPendingProblemId(null);
    // if sync succeeded, clean up from localStorage
    if (syncSucceeded) {
      const lss = getLocalSelections();
      delete lss[teamNumber];
      setLocalSelections(lss);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold glow-text">Welcome, {teamName}!</h1>
            <p className="text-muted-foreground mt-2">
              {selectedProblem 
                ? 'You have selected a problem statement' 
                : 'Select your problem statement'}
            </p>
          </div>
          <Button variant="destructive" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>

        {selectedProblem && (
          <Card className="glass-card border-glass-border mb-6 border-primary/50">
            <CardHeader>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-primary" />
                <CardTitle className="text-primary">Your Selected Problem</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <h3 className="text-xl font-semibold mb-2">
                  {problems.find((p) => p.id === selectedProblem)?.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  {problems.find((p) => p.id === selectedProblem)?.description}
                </p>
                <p className="text-xs text-primary mt-2">You cannot change your selection. You may re-confirm your choice.</p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {problems.map((problem) => {
            const slotsLeft = 3 - (problem.selectedBy?.length || 0);
            const isSelected = selectedProblem === problem.id;
            const isFull = slotsLeft === 0;
            const canSelect = !selectedProblem && !isFull;

            return (
              <Card
                key={problem.id}
                className={`glass-card border-glass-border transition-all hover:scale-[1.02] ${
                  isSelected ? 'border-primary/50 ring-2 ring-primary/20' : ''
                }`}
              >
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <CardTitle className="text-xl">{problem.title}</CardTitle>
                      <CardDescription className="mt-2">
                        {problem.description}
                      </CardDescription>
                    </div>
                    <Badge
                      variant={isFull ? 'destructive' : slotsLeft === 1 ? 'secondary' : 'default'}
                      className="ml-2"
                    >
                      {slotsLeft} slot{slotsLeft !== 1 ? 's' : ''} left
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  {isSelected ? (
                    <Button className="w-full" disabled>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Selected
                    </Button>
                  ) : (
                    <Button
                      onClick={() => handleSelectProblem(problem.id)}
                      disabled={!canSelect}
                      className="w-full bg-primary hover:bg-primary/90"
                    >
                      {isFull ? (
                        <>
                          <Lock className="mr-2 h-4 w-4" />
                          Limit Completed
                        </>
                      ) : selectedProblem ? (
                        'Already Selected Another Problem'
                      ) : (
                        'Select This Problem'
                      )}
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {problems.length === 0 && (
          <Card className="glass-card border-glass-border">
            <CardContent className="text-center py-12">
              <p className="text-muted-foreground">
                No problem statements available yet. Please wait for admin to upload them.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <AlertDialogContent className="glass-card border-glass-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Problem Selection</AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <p>
                Are you sure you want to select this problem statement? 
                <strong className="block mt-2 text-foreground">
                  {problems.find((p) => p.id === pendingProblemId)?.title}
                </strong>
              </p>
              <p className="text-sm">
                Once confirmed, you cannot change your selection.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmSelection} className="bg-primary hover:bg-primary/90">
              Confirm Selection
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ParticipantDashboard;
