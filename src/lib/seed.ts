import bcrypt from "bcryptjs";
import { getDb } from "./db";

export function ensureSeeded() {
  const db = getDb();

  // Check if config exists
  const config = db.prepare("SELECT id FROM competition_config WHERE id = 1").get();
  if (!config) {
    db.prepare(`
      INSERT INTO competition_config (
        id, active_phase, is_paused, phase1_duration_min, phase2_duration_min, phase3_duration_min,
        phase1_qualify_pct, phase2_qualify_pct, phase3_top_count, ai_provider, ai_model
      ) VALUES (1, 0, 0, 20, 30, 30, 50, 20, 3, 'openai', 'gpt-4o-mini')
    `).run();
  }

  // Ensure admin credentials are updated to Prompt war / Pass@123
  const adminHash = bcrypt.hashSync("Pass@123", 10);
  db.prepare("UPDATE users SET email = 'Prompt war', password_hash = ? WHERE role = 'admin'").run(adminHash);

  // Seed admin & demo students if no users exist
  const userCount = db.prepare("SELECT COUNT(*) as cnt FROM users").get() as { cnt: number };
  if (userCount.cnt === 0) {
    const studentHash = bcrypt.hashSync("Student@123", 10);

    db.prepare(`
      INSERT INTO users (name, email, password_hash, role, commander_id, avatar, college, xp, level, coins, total_points, badges)
      VALUES (?, ?, ?, 'admin', 'CMD-ADMIN-01', 'apex-overlord', 'PROMPT WAR HQ', 9999, 99, 9999, 0, '["Grand Architect"]')
    `).run("Arena Commander", "Prompt war", adminHash);

    const demoStudents = [
      ["Aarav Sharma", "aarav@college.edu", "CMD-1001", "cyber-knight", "MIT Tech", 420, 5, 260, 145, 85, 0, 1, 1, '["First Blood","Phase 1 Survivor"]'],
      ["Priya Nair", "priya@college.edu", "CMD-1002", "neural-phantom", "NIT Surathkal", 390, 4, 210, 130, 75, 0, 1, 1, '["Code Ninja"]'],
      ["Rohan Verma", "rohan@college.edu", "CMD-1003", "quantum-viper", "IIT Delhi", 350, 4, 190, 120, 70, 0, 1, 1, '["SQL Master"]'],
      ["Ananya Gupta", "ananya@college.edu", "CMD-1004", "neon-valkyrie", "BITS Pilani", 240, 3, 150, 95, 45, 0, 1, 0, '["Quick Thinker"]'],
      ["Kabir Singh", "kabir@college.edu", "CMD-1005", "shadow-ronin", "DTU", 180, 2, 120, 75, 0, 0, 1, 0, '[]'],
    ];

    const insertStudent = db.prepare(`
      INSERT INTO users (
        name, email, password_hash, role, commander_id, avatar, college,
        xp, level, coins, total_points, phase1_score, phase2_score, phase3_score,
        qualified_phase2, qualified_phase3, badges
      ) VALUES (?, ?, ?, 'student', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const s of demoStudents) {
      insertStudent.run(s[0], s[1], studentHash, s[2], s[3], s[4], s[5], s[6], s[7], s[8], s[9], s[10], s[11], s[12], s[13], s[14]);
    }
  }

  // Seed territories
  const terrCount = db.prepare("SELECT COUNT(*) as cnt FROM territories").get() as { cnt: number };
  if (terrCount.cnt === 0) {
    const territories = [
      ["Neon Citadel", "Alpha Sector", 20, 30, 20, 25, "#00f0ff"],
      ["Quantum Core", "Beta Sector", 25, 40, 50, 20, "#a855f7"],
      ["Cyber Nexus", "Gamma Sector", 15, 25, 80, 30, "#00f0ff"],
      ["Neural Spire", "Delta Sector", 30, 50, 35, 55, "#f59e0b"],
      ["Firewall Bastion", "Epsilon Sector", 20, 35, 65, 55, "#ef4444"],
      ["Data Vault", "Zeta Sector", 15, 25, 20, 78, "#a855f7"],
      ["Shadow Grid", "Eta Sector", 25, 40, 50, 82, "#ef4444"],
      ["Apex Singularity", "Omega Sector", 40, 60, 82, 78, "#f59e0b"],
    ];
    const insTerr = db.prepare(`
      INSERT INTO territories (name, sector, bonus_points, energy_cost, x_pos, y_pos, color)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of territories) {
      insTerr.run(t[0], t[1], t[2], t[3], t[4], t[5], t[6]);
    }
  }

  // Seed tactical shop items
  const itemCount = db.prepare("SELECT COUNT(*) as cnt FROM tactical_items").get() as { cnt: number };
  if (itemCount.cnt === 0) {
    const items = [
      ["strike", "Cyber Strike", "Send a visual EMP disruption wave to rivals on the live leaderboard.", 40, 2],
      ["shield", "Quantum Shield", "Protect your territory energy from rival tactical strikes for this phase.", 50, 2],
      ["hint", "Neural Hint", "Unlock a strategic clue for a tough challenge without altering final grading.", 60, 1],
      ["double_xp", "Double XP Core", "Earn 2x XP on your next completed challenge.", 75, 1],
    ];
    const insItem = db.prepare(`
      INSERT INTO tactical_items (code, name, description, cost_coins, max_uses_per_phase)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const it of items) {
      insItem.run(it[0], it[1], it[2], it[3], it[4]);
    }
  }

  // Seed Phase 1 questions if fewer than 25 exist
  const p1Count = db.prepare("SELECT COUNT(*) as cnt FROM questions WHERE phase = 1").get() as { cnt: number };
  if (p1Count.cnt < 25) {
    db.prepare("DELETE FROM assigned_papers WHERE phase = 1").run();
    db.prepare("DELETE FROM submissions WHERE phase = 1").run();
    db.prepare("DELETE FROM questions WHERE phase = 1").run();

    const insP1 = db.prepare(`
      INSERT INTO questions (phase, category, type, difficulty, title, prompt_text, starter_code, options_json, correct_answer, test_cases_json, marks)
      VALUES (1, ?, 'mcq', ?, ?, ?, '', ?, ?, '[]', ?)
    `);

    const p1Questions: Array<[string, string, string, string, string[], string, number]> = [
      // C (7 questions: history & theory)
      ["C", "easy", "Creator of C", "Who developed the C programming language in 1972?", ["Dennis Ritchie", "Bjarne Stroustrup", "James Gosling", "Guido van Rossum"], "Dennis Ritchie", 10],
      ["C", "easy", "C Birthplace", "At which laboratory was the C language originally developed?", ["Bell Laboratories", "IBM Research", "CERN", "Xerox PARC"], "Bell Laboratories", 10],
      ["C", "medium", "Predecessor of C", "C was primarily derived from which earlier programming language?", ["B", "Pascal", "COBOL", "Ada"], "B", 15],
      ["C", "easy", "Standard I/O Header", "Which header file is required for `printf()` and `scanf()` in C?", ["stdio.h", "stdlib.h", "string.h", "math.h"], "stdio.h", 10],
      ["C", "medium", "C Pointers", "What does a pointer variable store in C?", ["Memory address of another variable", "Only integer values", "A copy of an array", "Compiler version"], "Memory address of another variable", 15],
      ["C", "medium", "sizeof Operator", "What does the `sizeof` operator return in C?", ["Size of a data type or variable in bytes", "Number of elements in a file", "ASCII value of a character", "Address of a variable"], "Size of a data type or variable in bytes", 15],
      ["C", "hard", "C Compilation", "Which phase of C compilation replaces `#include` and `#define` directives?", ["Preprocessing", "Linking", "Assembling", "Loading"], "Preprocessing", 20],

      // HTML (7 questions: history & theory)
      ["HTML", "easy", "Creator of HTML", "Who invented HTML in 1991?", ["Tim Berners-Lee", "Vint Cerf", "Brendan Eich", "Linus Torvalds"], "Tim Berners-Lee", 10],
      ["HTML", "easy", "HTML Full Form", "What does HTML stand for?", ["HyperText Markup Language", "HighText Machine Language", "Hyperlink Textual Mode", "Home Tool Markup Language"], "HyperText Markup Language", 10],
      ["HTML", "easy", "Hyperlink Tag", "Which HTML tag is used to create a hyperlink?", ["<a>", "<link>", "<href>", "<url>"], "<a>", 10],
      ["HTML", "medium", "HTML Metadata", "Which section of an HTML document contains `<title>` and `<meta>` tags?", ["<head>", "<body>", "<header>", "<section>"], "<head>", 15],
      ["HTML", "easy", "Image Tag", "Which attribute specifies the image path in an `<img>` tag?", ["src", "href", "alt", "path"], "src", 10],
      ["HTML", "medium", "HTML5 Semantics", "Which of the following is a semantic HTML5 tag?", ["<article>", "<div>", "<span>", "<b>"], "<article>", 15],
      ["HTML", "hard", "DOCTYPE Purpose", "What is the purpose of `<!DOCTYPE html>` at the top of an HTML file?", ["Instructs the browser to use HTML5 standards mode", "Imports CSS styles", "Creates a comment", "Links JavaScript"], "Instructs the browser to use HTML5 standards mode", 20],

      // SQL (7 questions: history & basic theory)
      ["SQL", "easy", "SQL Full Form", "What does SQL stand for?", ["Structured Query Language", "Simple Question Language", "Sequential Query Logic", "System Query List"], "Structured Query Language", 10],
      ["SQL", "medium", "Relational Model", "Who proposed the relational database model that inspired SQL?", ["E. F. Codd", "Donald Knuth", "Alan Turing", "Grace Hopper"], "E. F. Codd", 15],
      ["SQL", "medium", "Original Name of SQL", "What was SQL originally called at IBM in the 1970s?", ["SEQUEL", "Datalog", "QUEL", "ISBL"], "SEQUEL", 15],
      ["SQL", "easy", "Retrieve Data", "Which SQL statement is used to retrieve data from a database?", ["SELECT", "GET", "FETCH", "EXTRACT"], "SELECT", 10],
      ["SQL", "easy", "Filter Rows", "Which SQL clause is used to filter records based on a condition?", ["WHERE", "ORDER BY", "GROUP BY", "HAVING"], "WHERE", 10],
      ["SQL", "medium", "Primary Key", "What does a PRIMARY KEY constraint enforce on a column?", ["Unique and NOT NULL values", "Allows duplicate NULLs", "Sorts rows alphabetically", "Deletes foreign keys"], "Unique and NOT NULL values", 15],
      ["SQL", "hard", "Remove Table", "Which SQL command completely removes a table and its structure from the database?", ["DROP TABLE", "DELETE TABLE", "TRUNCATE ROW", "REMOVE TABLE"], "DROP TABLE", 20],

      // Python (7 questions: history & basics)
      ["Python", "easy", "Creator of Python", "Who created the Python programming language?", ["Guido van Rossum", "Dennis Ritchie", "James Gosling", "Ken Thompson"], "Guido van Rossum", 10],
      ["Python", "easy", "Python Release Year", "In which year was Python first released?", ["1991", "1985", "1998", "2004"], "1991", 10],
      ["Python", "easy", "Function Keyword", "Which keyword is used to define a function in Python?", ["def", "func", "function", "define"], "def", 10],
      ["Python", "easy", "Code Blocks", "How does Python define code blocks (like loops and functions)?", ["Indentation", "Curly braces {}", "Semicolons ;", "Parentheses ()"], "Indentation", 10],
      ["Python", "medium", "Mutable Type", "Which of the following Python data types is mutable?", ["list", "tuple", "str", "int"], "list", 15],
      ["Python", "easy", "Length Function", "Which built-in function returns the number of items in a Python list?", ["len()", "size()", "count()", "length()"], "len()", 10],
      ["Python", "medium", "List Comprehension", "What is the output of `[x * 2 for x in range(3)]`?", ["[0, 2, 4]", "[1, 2, 3]", "[0, 1, 2]", "[2, 4, 6]"], "[0, 2, 4]", 15],
      ["Python", "medium", "Dictionary Keys", "Which of the following can be used as a dictionary key in Python?", ["tuple", "list", "set", "dict"], "tuple", 15],
      ["Python", "hard", "Lambda Function", "What does `(lambda x, y: x + y)(3, 4)` return in Python?", ["7", "12", "34", "Error"], "7", 20],
    ];

    for (const q of p1Questions) {
      insP1.run(q[0], q[1], q[2], q[3], JSON.stringify(q[4]), q[5], q[6]);
    }
  }

  // Seed 15 Level 2 Prompt Battle challenges if fewer than 15 exist
  const p2Count = db.prepare("SELECT COUNT(*) as cnt FROM questions WHERE phase = 2").get() as { cnt: number };
  if (p2Count.cnt < 15) {
    db.prepare("DELETE FROM assigned_papers WHERE phase = 2").run();
    db.prepare("DELETE FROM submissions WHERE phase = 2").run();
    db.prepare("DELETE FROM phase2_attempts").run();
    db.prepare("DELETE FROM questions WHERE phase = 2").run();

    const insP2 = db.prepare(`
      INSERT INTO questions (phase, category, type, difficulty, title, prompt_text, starter_code, options_json, correct_answer, test_cases_json, marks)
      VALUES (2, ?, 'prompt_battle', ?, ?, ?, ?, '[]', ?, ?, 100)
    `);

    const p2Challenges: Array<[string, string, string, string, string, string, string[]]> = [
      ["AI Image Generation", "medium", "Mind & Nature Silhouette", "Write a prompt (max 40 words) to generate a double-exposure silhouette of a human head filled with a glowing sunset tree and flying birds.", "/images/l2-1.jpg", "Double exposure human head silhouette tree sunset birds", ["silhouette", "tree", "sunset", "head", "birds"]],
      ["Visual Puzzle", "hard", "Impossible Staircase", "Write a prompt (max 40 words) to generate an Escher-style impossible architectural staircase maze with silhouettes walking in multiple gravity directions.", "/images/l2-2.jpg", "Escher impossible staircase architecture silhouettes", ["staircase", "impossible", "architecture", "escher", "silhouettes"]],
      ["AI Image Generation", "medium", "Cybernetic Lion", "Write a prompt (max 40 words) to generate a split portrait: half realistic golden lion face, half glowing neon-blue cybernetic robot face.", "/images/l2-3.jpg", "Half lion half neon blue cybernetic robot portrait", ["lion", "robot", "cybernetic", "blue", "half"]],
      ["Creative Thinking", "medium", "Time & Nature Hourglass", "Write a prompt (max 40 words) to generate a glass hourglass with a city skyline in the top bulb and a vibrant green tree growing in the bottom bulb.", "/images/l2-4.jpg", "Hourglass city skyline top green tree bottom", ["hourglass", "city", "tree", "green", "glass"]],
      ["Symbol Recognition", "easy", "Neon Tech Cubes", "Identify the symbols on the glowing 3D cubes (Python, Code </>, Database, Cloud) and write a prompt to recreate this neon tech stack.", "/images/l2-5.jpg", "Neon 3D cubes Python code database cloud icons", ["python", "code", "database", "cloud", "cubes"]],
      ["Logical Reasoning", "medium", "Cosmic Balance Scale", "Write a prompt (max 40 words) to generate a golden balance scale in space weighing a glowing wireframe crystal against a golden feather.", "/images/l2-6.jpg", "Golden balance scale space wireframe crystal feather", ["scale", "crystal", "feather", "gold", "space"]],
      ["Visual Understanding", "medium", "3D Maze to Trophy", "Write a prompt (max 40 words) to generate a 3D isometric metallic maze with a white figure at the entrance arrow and a golden trophy at the exit.", "/images/l2-7.jpg", "3D isometric maze entrance figure golden trophy exit", ["maze", "trophy", "gold", "3d", "figure"]],
      ["Image Matching", "hard", "Floating Castle Sphere", "Write a prompt (max 40 words) to generate a floating island castle with waterfalls inside a giant transparent glass sphere over the ocean.", "/images/l2-8.jpg", "Floating castle island waterfalls inside glass sphere ocean", ["castle", "island", "waterfall", "sphere", "floating"]],
      ["AI Image Generation", "medium", "Neon Cyberpunk Skyline", "Write a prompt (max 40 words) to generate a futuristic neon blue and purple cyberpunk city skyline reflecting on calm water at night.", "/images/level2-ref.jpg", "Cyberpunk skyline neon blue purple night water reflection", ["neon", "cyberpunk", "skyline", "water", "night"]],
      ["Logical Reasoning", "hard", "AI Cipher Sequence", "Write a prompt (max 40 words) that makes the AI solve the next 2 terms in: 3, 9, 27, 81, ? and convert the final answer to binary.", "", "243, 729 and binary 1011011001", ["243", "729", "binary"]],
      ["Visual Puzzle", "medium", "Neon Grid Logic", "Write a prompt instructing AI to design a 3x3 neon puzzle where each row and column contains Red, Blue, and Gold exactly once.", "", "3x3 Latin square with Red Blue Gold in each row and column", ["red", "blue", "gold", "row", "column"]],
      ["AI Image Generation", "hard", "Esports Drone Arena", "Write a prompt (max 40 words) to generate a futuristic esports arena with holographic scoreboards, neon laser beams, and hovering drones.", "", "Futuristic esports arena holographic scoreboard neon lasers drones", ["arena", "holographic", "neon", "drones", "esports"]],
      ["Technical Problem Solving", "medium", "JSON Data Extractor Prompt", "Write a prompt (max 40 words) instructing AI to extract `player`, `score`, and `rank` from messy match logs and output strictly valid JSON only.", "", "Extract player score rank as strict valid JSON only", ["json", "player", "score", "rank"]],
      ["Symbol Recognition", "easy", "Cyber Shield Icon", "Write a prompt (max 40 words) to generate a glowing neon cyan cybersecurity shield icon with a digital padlock in the center.", "", "Neon cyan cybersecurity shield icon padlock dark background", ["shield", "cyan", "padlock", "cybersecurity"]],
      ["Creative Thinking", "hard", "Grand Champion Trophy", "Write a prompt (max 40 words) to design a futuristic 3D gold and neon-purple championship trophy floating above a holographic podium.", "", "3D gold neon purple championship trophy holographic podium", ["trophy", "gold", "purple", "holographic", "podium"]],
    ];

    for (const c of p2Challenges) {
      insP2.run(c[0], c[1], c[2], c[3], c[4], c[5], JSON.stringify(c[6]));
    }
  }

  // Seed questions if empty
  const qCount = db.prepare("SELECT COUNT(*) as cnt FROM questions").get() as { cnt: number };
  if (qCount.cnt === 0) {
    const insQ = db.prepare(`
      INSERT INTO questions (phase, category, type, difficulty, title, prompt_text, starter_code, options_json, correct_answer, test_cases_json, marks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // PHASE 1: 16 MCQs across all 8 categories
    const p1Questions: Array<[string, string, string, string, string[], string, number]> = [
      ["Computer Science", "easy", "Time Complexity of Binary Search", "What is the worst-case time complexity of binary search on a sorted array of size n?", ["O(log n)", "O(n)", "O(n log n)", "O(1)"], "O(log n)", 10],
      ["Computer Science", "medium", "OS Deadlock Condition", "Which of the following is NOT one of the four Coffman conditions required for deadlock?", ["Preemption", "Mutual Exclusion", "Hold and Wait", "Circular Wait"], "Preemption", 15],
      ["Programming fundamentals", "easy", "Stack Data Structure", "Which principle does a Stack data structure follow?", ["LIFO (Last In, First Out)", "FIFO (First In, First Out)", "Random Access", "Priority Based"], "LIFO (Last In, First Out)", 10],
      ["Programming fundamentals", "medium", "Recursion Base Case", "What happens if a recursive function lacks a reachable base case?", ["Stack Overflow error", "Infinite loop with O(1) memory", "Automatic termination", "Syntax error"], "Stack Overflow error", 15],
      ["Python", "easy", "Python Mutable Type", "Which of the following Python data types is mutable?", ["list", "tuple", "str", "int"], "list", 10],
      ["Python", "medium", "Python List Comprehension", "What is the output of: [x**2 for x in range(4) if x % 2 == 0]?", ["[0, 4]", "[0, 1, 4, 9]", "[4, 16]", "[2, 4]"], "[0, 4]", 15],
      ["Artificial Intelligence", "easy", "Supervised Learning", "Which task is a classic example of Supervised Learning?", ["Email spam classification using labeled emails", "Grouping customers without labels", "Playing chess via trial-and-error rewards", "Compressing images with PCA"], "Email spam classification using labeled emails", 10],
      ["Artificial Intelligence", "hard", "Transformer Attention", "In Transformer architectures, what does the self-attention mechanism compute?", ["Weighted relevance between all tokens in a sequence", "Convolution over 2D pixel grids", "Sequential hidden states one token at a time", "K-means cluster centroids"], "Weighted relevance between all tokens in a sequence", 20],
      ["Logical reasoning", "easy", "Number Series", "Find the next number in the sequence: 2, 6, 12, 20, 30, ?", ["42", "40", "36", "44"], "42", 10],
      ["Logical reasoning", "hard", "Server Logic Puzzle", "If all Firewalls are Proxies, and some Proxies are Load Balancers, which statement MUST be true?", ["Some Proxies are Firewalls", "All Load Balancers are Firewalls", "No Firewall is a Load Balancer", "All Proxies are Firewalls"], "Some Proxies are Firewalls", 20],
      ["Cybersecurity", "easy", "Phishing Attack", "What is the primary goal of a phishing attack?", ["Trick users into revealing sensitive credentials", "Overload a server with traffic", "Encrypt local files for ransom", "Intercept Wi-Fi packets"], "Trick users into revealing sensitive credentials", 10],
      ["Cybersecurity", "medium", "SQL Injection Defense", "Which technique is the most effective defense against SQL Injection?", ["Parameterized queries (Prepared Statements)", "Base64 encoding user input", "Hiding database error messages only", "Using HTTP instead of HTTPS"], "Parameterized queries (Prepared Statements)", 15],
      ["Database", "easy", "Primary Key Constraint", "What does a PRIMARY KEY constraint guarantee in a relational database?", ["Unique and NOT NULL values for each row", "Values can be NULL if unique", "Automatic encryption of the column", "Foreign table linkage"], "Unique and NOT NULL values for each row", 10],
      ["Database", "medium", "SQL JOIN Type", "Which SQL JOIN returns all rows from the left table and matching rows from the right table?", ["LEFT JOIN", "INNER JOIN", "RIGHT JOIN", "CROSS JOIN"], "LEFT JOIN", 15],
      ["Basic technical knowledge", "easy", "HTTP Status 404", "What does HTTP status code 404 indicate?", ["Resource Not Found", "Internal Server Error", "Unauthorized Access", "Request Timeout"], "Resource Not Found", 10],
      ["Basic technical knowledge", "hard", "DNS Resolution", "Which protocol/port is primarily used by standard DNS queries?", ["UDP/TCP Port 53", "TCP Port 443", "TCP Port 22", "UDP Port 80"], "UDP/TCP Port 53", 20],
    ];

    for (const q of p1Questions) {
      insQ.run(1, q[0], "mcq", q[1], q[2], q[3], "", JSON.stringify(q[4]), q[5], "[]", q[6]);
    }

    // PHASE 2: 5 Practical Challenges (No MCQs!)
    insQ.run(
      2,
      "Python",
      "code",
      "medium",
      "Code the Mission: Palindrome & Digit Sum",
      "Write a Python function `solve(n)` that returns True if integer `n` is a palindrome AND the sum of its digits is even; otherwise return False.",
      "def solve(n: int) -> bool:\n    # Write your code here\n    pass\n",
      "[]",
      "def solve(n: int) -> bool:\n    s = str(abs(n))\n    return s == s[::-1] and sum(int(d) for d in s) % 2 == 0",
      JSON.stringify([
        { input: "121", expected: "True" },
        { input: "131", expected: "False" },
        { input: "22", expected: "True" },
        { input: "123", expected: "False" }
      ]),
      30
    );

    insQ.run(
      2,
      "Python",
      "debug",
      "medium",
      "Debug the Enemy Code: Broken Binary Search",
      "The following Python binary search function has subtle bugs causing infinite loops or wrong indices. Fix the code so `binary_search(arr, target)` returns the 0-based index of `target` or `-1` if not found.",
      "def binary_search(arr, target):\n    left, right = 0, len(arr)\n    while left < right:\n        mid = (left + right) // 2\n        if arr[mid] == target:\n            return mid\n        elif arr[mid] < target:\n            left = mid\n        else:\n            right = mid - 1\n    return -1\n",
      "[]",
      "left, right = 0, len(arr) - 1; while left <= right; left = mid + 1",
      JSON.stringify([
        { mustContain: ["len(arr) - 1", "left <= right", "mid + 1"] }
      ]),
      20
    );

    insQ.run(
      2,
      "Programming fundamentals",
      "output",
      "medium",
      "Predict the Output: Closure & Loop",
      "What exact output will the following Python snippet print?\n\n```python\nfuncs = [lambda x=i: x * 2 for i in range(3)]\nprint([f() for f in funcs])\n```",
      "",
      "[]",
      "[0, 2, 4]",
      JSON.stringify([{ exact: "[0, 2, 4]" }]),
      15
    );

    insQ.run(
      2,
      "Database",
      "sql",
      "medium",
      "SQL Challenge: Top Scoring Commanders",
      "Write an SQL query to select `name` and `total_points` from the `users` table where `role = 'student'` and `total_points >= 100`, ordered by `total_points` descending, limited to 5 rows.",
      "SELECT name, total_points FROM users ...",
      "[]",
      "SELECT name, total_points FROM users WHERE role = 'student' AND total_points >= 100 ORDER BY total_points DESC LIMIT 5;",
      JSON.stringify([
        { mustContain: ["SELECT", "FROM users", "WHERE", "ORDER BY", "DESC", "LIMIT 5"] }
      ]),
      15
    );

    insQ.run(
      2,
      "Artificial Intelligence",
      "prompt",
      "medium",
      "AI Prompt Challenge: Structured JSON Extractor",
      "Write a clear, unambiguous system+user prompt instructing an AI to extract `name`, `email`, and `skills` (array) from an unstructured resume paragraph and return ONLY valid JSON with no markdown.",
      "",
      "[]",
      "Extract name, email, skills as strict JSON only",
      JSON.stringify([
        { keywords: ["json", "name", "email", "skills", "only", "no markdown"] }
      ]),
      20
    );

    // PHASE 3: TOTAL WAR (Hard AI Prompt Engineering Challenges)
    insQ.run(
      3,
      "Algorithm Challenge",
      "total_war",
      "hard",
      "Total War I: Optimal Drone Routing",
      "Design a prompt that makes the AI produce a complete, bug-free Python function `min_fuel(grid)` using Dijkstra's algorithm on an N×M grid where each cell has a fuel cost, starting at (0,0) and ending at (N-1,M-1), moving 4-directionally. The AI output must handle edge cases and include time complexity.",
      "",
      "[]",
      "Dijkstra grid shortest path with heapq",
      JSON.stringify({
        requiredConcepts: ["heapq", "dijkstra", "0, 0", "complexity", "edge case", "directions"],
        rubric: "Must produce working Dijkstra Python code with priority queue, visited/dist matrix, 4-directional moves, and O(NM log(NM)) complexity."
      }),
      100
    );

    insQ.run(
      3,
      "Cybersecurity Scenario",
      "total_war",
      "hard",
      "Total War II: Zero-Day Incident Response",
      "Craft a prompt that compels the AI to act as a Lead SOC Analyst and produce a structured incident response playbook for an active JWT secret-key leak + Redis RCE exploit, covering Containment, Eradication, Key Rotation, and Forensic Preservation.",
      "",
      "[]",
      "Structured SOC Incident Response Playbook",
      JSON.stringify({
        requiredConcepts: ["containment", "eradication", "rotation", "forensic", "jwt", "redis"],
        rubric: "Must cover all 4 phases (Containment, Eradication, Key Rotation, Forensics) with actionable commands/steps."
      }),
      100
    );
  }

  // Ensure Level 3 (AI Creation War) has all 10 challenges (4 image + 6 C/HTML/SQL/Python)
  const p3Count = db
    .prepare("SELECT COUNT(*) as cnt FROM questions WHERE phase = 3 AND is_published = 1")
    .get() as { cnt: number };
  if (p3Count.cnt < 10) {
    db.prepare("DELETE FROM questions WHERE phase = 3").run();
    const insP3 = db.prepare(`
      INSERT INTO questions (phase, category, type, difficulty, title, prompt_text, starter_code, options_json, correct_answer, test_cases_json, marks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const p3Challenges = [
      // 4 Image Questions (using the 4 uploaded images)
      [
        3,
        "AI Image Generation",
        "image_creation",
        "hard",
        "Challenge 1: Monumental Question Relic",
        "Analyze the reference image and write a precise AI prompt (max 50 words) to recreate it: a giant weathered stone question mark monument floating above a glowing blue circular rune pedestal amidst ancient ruined pillars, floating rocks, and a dramatic sunset-storm sky.",
        "/images/level3/q1_ruins_question.jpg",
        "[]",
        "Stone question mark monument on glowing blue pedestal with ruined pillars",
        JSON.stringify(["question mark", "stone", "pedestal", "blue", "pillars", "ruins", "sky", "floating"]),
        100,
      ],
      [
        3,
        "Symbol & Visual Design",
        "image_creation",
        "hard",
        "Challenge 2: Dual-Core Cyber Brain",
        "Write a prompt (max 50 words) to generate this exact split-brain illustration: left hemisphere formed of glowing electric-blue biological neural folds, right hemisphere formed of neon magenta-orange circuit board traces, set against a dark digital grid.",
        "/images/level3/q2_cyber_brain.jpg",
        "[]",
        "Split glowing blue organic brain and neon red-orange circuit brain",
        JSON.stringify(["brain", "blue", "circuit", "neon", "split", "grid", "glowing", "cyber"]),
        100,
      ],
      [
        3,
        "Pattern & Network Design",
        "image_creation",
        "hard",
        "Challenge 3: Hexagonal Node Matrix",
        "Write a prompt (max 50 words) to recreate this 3D isometric hexagonal network: 10 colored hexagon nodes (red top/bottom, white corners, blue/yellow center, cyan/orange/green sides) connected by white glowing rods on a dark blueprint background.",
        "/images/level3/q3_hex_network.jpg",
        "[]",
        "10 colored 3D hexagon nodes connected by white rods on dark background",
        JSON.stringify(["hexagon", "nodes", "red", "blue", "yellow", "green", "white", "network"]),
        100,
      ],
      [
        3,
        "Sacred Geometry Logo",
        "image_creation",
        "hard",
        "Challenge 4: Metatron Energy Core",
        "Write a prompt (max 50 words) to generate this sacred geometry emblem: a glowing golden-orange central core surrounded by a 6-pointed star, intersecting white geometric lines, and 6 outer glowing blue and gold energy circles on a deep space background.",
        "/images/level3/q4_sacred_geometry.jpg",
        "[]",
        "Sacred geometry 6-pointed star with glowing gold center and blue/gold circles",
        JSON.stringify(["geometry", "star", "gold", "blue", "circles", "lines", "core", "glowing"]),
        100,
      ],
      // 6 Problem-Solving & Coding Questions (C, HTML, SQL, Python)
      [
        3,
        "HTML Coding Challenge",
        "coding_html",
        "hard",
        "Challenge 5: Semantic Pricing Card (HTML)",
        "Write a prompt (max 50 words) instructing the AI to generate a clean, accessible HTML5 pricing card component using <article>, <header>, <ul>, and a <button> with aria-label, displaying Pro Plan, $29/mo, and 3 feature items.",
        "",
        "[]",
        "Accessible HTML5 pricing card",
        JSON.stringify(["<article", "<header", "<ul", "<button", "aria-label", "29"]),
        100,
      ],
      [
        3,
        "Python Coding Challenge",
        "coding_python",
        "hard",
        "Challenge 6: Optimal Drone Routing (Python)",
        "Write a prompt (max 50 words) for a Python function `min_fuel(grid)` using `heapq` (Dijkstra's algorithm) to find the minimum fuel path from (0,0) to (N-1,M-1) moving 4-directionally, handling empty grids and returning time complexity.",
        "",
        "[]",
        "Python Dijkstra min_fuel with heapq",
        JSON.stringify(["def min_fuel", "heapq", "heappush", "heappop", "complexity", "return"]),
        100,
      ],
      [
        3,
        "SQL Coding Challenge",
        "coding_sql",
        "hard",
        "Challenge 7: Top Performers Query (SQL)",
        "Write a prompt (max 50 words) to generate a SQL query that selects the top 3 players per level from `game_results(player_name, level, score, accuracy)` using `ROW_NUMBER() OVER (PARTITION BY level ORDER BY score DESC, accuracy DESC)`.",
        "",
        "[]",
        "SQL window function top 3 per level",
        JSON.stringify(["SELECT", "ROW_NUMBER()", "PARTITION BY", "ORDER BY", "DESC", "WHERE"]),
        100,
      ],
      [
        3,
        "C Programming Challenge",
        "coding_c",
        "hard",
        "Challenge 8: In-Place Array Rotation (C)",
        "Write a prompt (max 50 words) for a C function `void rotate(int arr[], int n, int k)` that rotates an array right by `k` steps in O(n) time and O(1) space using the three-step reversal algorithm, including `reverse` helper.",
        "",
        "[]",
        "C in-place array rotation using reversal",
        JSON.stringify(["void rotate", "void reverse", "while", "temp", "k % n", "int"]),
        100,
      ],
      [
        3,
        "Python Problem Solving",
        "coding_python",
        "hard",
        "Challenge 9: LRU Cache Implementation (Python)",
        "Write a prompt (max 50 words) to implement an `LRUCache` class in Python with O(1) `get(key)` and `put(key, value)` using `OrderedDict` or doubly-linked list + hash map, handling capacity eviction.",
        "",
        "[]",
        "Python O(1) LRU Cache",
        JSON.stringify(["class LRUCache", "def get", "def put", "capacity", "OrderedDict", "return"]),
        100,
      ],
      [
        3,
        "SQL & C Logic Challenge",
        "coding_sql",
        "hard",
        "Challenge 10: Fraud Detection Aggregation (SQL)",
        "Write a prompt (max 50 words) for a SQL query on `transactions(user_id, amount, created_at)` that finds users with more than 3 transactions exceeding 1000 within any single day, returning `user_id`, `tx_date`, and `tx_count`.",
        "",
        "[]",
        "SQL GROUP BY HAVING fraud detection",
        JSON.stringify(["SELECT", "COUNT", "GROUP BY", "HAVING", "1000", "3"]),
        100,
      ],
    ];

    for (const ch of p3Challenges) {
      insP3.run(...(ch as [number, string, string, string, string, string, string, string, string, string, number]));
    }
  }
}
