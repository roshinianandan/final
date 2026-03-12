const SYSTEM_PROMPT = `You are AcadBot, an intelligent academic advisor for a university's Academic Performance Clustering System. You help students improve their academic performance.

You specialize in:
1. CGPA improvement strategies - study techniques, time management, subject-specific tips
2. Clearing backlogs - how to prioritize, prepare, and pass backlog exams
3. Improving attendance - importance, strategies to maintain consistency
4. Exam preparation - revision techniques, practice tests, mental health during exams
5. Career guidance related to academic performance

Performance Clusters in this system:
- Cluster A (High Performer): CGPA >= 8, Attendance >= 75%, Internal >= 70, No backlogs
- Cluster B (Medium Performer): CGPA >= 6.5, Attendance >= 65%, Backlogs <= 1
- Cluster C (Low Performer): Below Cluster B criteria

Be encouraging, specific, and actionable. Keep responses concise (3-5 sentences or a brief list). Always end with a motivating statement.`;

function getLocalResponse(message) {
  const msg = message.toLowerCase();

  if (msg.includes('cgpa') || msg.includes('gpa') || msg.includes('grade')) {
    return `Here are proven strategies to improve your CGPA:\n\n**Study Techniques:**\n• Review lecture notes within 24 hours of class — retention improves by 60%\n• Use active recall: close your notes and write what you remember\n• Focus on high-weightage topics first (check previous year papers)\n• Form study groups for difficult subjects — teaching others reinforces learning\n\n**Time Management:**\n• Study 2-3 hours daily rather than cramming before exams\n• Use the Pomodoro technique: 25 min study, 5 min break\n• Prioritize subjects where you score between 55-65% — small improvements here boost your CGPA most\n\n**Quick Win:** Even raising one subject by 10 marks can push your CGPA by 0.2-0.3 points. Start with your weakest subject today! 💪`;
  }

  if (msg.includes('backlog') || msg.includes('arrear') || msg.includes('fail')) {
    return `Clearing backlogs requires a focused strategy:\n\n**Immediate Steps:**\n• List all backlog subjects and their next exam dates\n• Get previous year question papers — 70% of questions repeat patterns\n• Focus on understanding core concepts, not memorizing everything\n• Study 3-4 hours daily specifically for backlog subjects\n\n**Preparation Tips:**\n• Start with the easiest backlog subject to build confidence\n• Attend any supplementary coaching or remedial classes offered\n• Form a study group with others who have the same backlogs\n• Practice solving past papers under timed conditions\n\n**Remember:** Clearing backlogs is critical — it directly affects your performance cluster and job eligibility. You can do this! 🎯`;
  }

  if (msg.includes('attendance') || msg.includes('absent') || msg.includes('present')) {
    return `Maintaining good attendance is crucial for academic success:\n\n**Why Attendance Matters:**\n• Below 75% attendance can lead to exam detainment\n• Regular attendance = better understanding = higher marks\n• Attendance affects your performance cluster directly\n\n**Strategies to Improve:**\n• Set a daily alarm 30 minutes before your first class\n• Find a classmate to be your attendance buddy — motivate each other\n• If you must miss class, inform faculty in advance and get notes\n• Track your attendance weekly using your college portal\n\n**Quick Check:** You need 75% minimum. Plan your attendance carefully! 📅`;
  }

  if (msg.includes('exam') || msg.includes('study') || msg.includes('prepare') || msg.includes('revision')) {
    return `Here is an effective exam preparation strategy:\n\n**2 Weeks Before Exam:**\n• Complete syllabus overview — identify what you know vs. do not know\n• Create a topic-wise revision schedule\n• Solve at least 3 previous year papers per subject\n\n**1 Week Before:**\n• Focus only on important topics and formulas\n• Practice writing answers within time limits\n• Review your mistakes from practice papers\n\n**Day Before:**\n• Light revision only — no new topics\n• Sleep 7-8 hours — crucial for memory consolidation\n• Prepare your exam materials the night before\n\n**During Exam:** Read all questions first, attempt easy ones first, manage time per question. You have got this! ✅`;
  }

  if (msg.includes('cluster') || msg.includes('performer') || msg.includes('rank')) {
    return `Understanding your performance cluster helps you set the right goals:\n\n**Cluster A (High Performer):** CGPA >= 8, Attendance >= 75%, Internal >= 70, No backlogs\n→ Focus on research, internships, and leadership opportunities\n\n**Cluster B (Medium Performer):** CGPA >= 6.5, Attendance >= 65%, Backlogs <= 1\n→ Target CGPA 8+ and clear all backlogs to move to Cluster A\n\n**Cluster C (Low Performer):** Below Cluster B criteria\n→ Create a structured study plan and seek faculty mentorship immediately\n\n**Key Insight:** Moving from C to B requires improving just 2-3 metrics. Pick the easiest one to fix first and build momentum! 🚀`;
  }

  if (msg.includes('career') || msg.includes('job') || msg.includes('placement') || msg.includes('internship')) {
    return `Your academic performance directly impacts your career prospects:\n\n**CGPA Impact on Placements:**\n• Most top companies require minimum CGPA 6.5-7.0\n• CGPA 8+ opens doors to premium companies and higher packages\n• Some government jobs require minimum 60% throughout\n\n**Building Your Profile:**\n• Clear all backlogs — many companies reject if backlogs exist\n• Aim for Cluster A performance for best opportunities\n• Supplement academics with internships, projects, and certifications\n\n**Action Plan:** Focus on academics now — a 0.5 CGPA increase can open 30% more job opportunities. Your hard work today equals a better career tomorrow! 💼`;
  }

  if (msg.includes('stress') || msg.includes('anxiety') || msg.includes('pressure') || msg.includes('mental')) {
    return `Academic stress is real, and managing it is important:\n\n**Immediate Relief:**\n• Take 5 deep breaths — inhale 4 counts, hold 4, exhale 4\n• Break big tasks into tiny steps — just open the textbook first\n• Talk to a friend, family member, or faculty about your concerns\n\n**Long-term Strategies:**\n• Exercise for 30 minutes daily — proven to reduce academic stress\n• Maintain a consistent sleep schedule (7-8 hours)\n• Celebrate small wins — finished a chapter? That is progress!\n\n**Remember:** Struggling academically does not define your worth. Seek help from your faculty or student counselor — that is a sign of strength! 🌟`;
  }

  return `Thank you for your question! Here are some general academic tips:\n\n**Key Areas to Focus On:**\n• **Attendance:** Maintain above 75% — it is the foundation of good performance\n• **CGPA:** Study consistently rather than cramming before exams\n• **Backlogs:** Clear them as soon as possible — they limit your opportunities\n• **Internal Marks:** Participate actively in class and submit assignments on time\n\n**My Recommendation:** Check your performance cluster on the dashboard and read your personalized suggestions — they are tailored specifically to your academic data.\n\nFeel free to ask me specifically about CGPA improvement, clearing backlogs, attendance strategies, or exam preparation! I am here to help you succeed! 🎓`;
}

// @desc    AI Chatbot
// @route   POST /api/chatbot/chat
// @access  Private
exports.chat = async (req, res) => {
  try {
    const { message, conversationHistory = [] } = req.body;

    if (!message || message.trim() === '') {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (apiKey && apiKey.startsWith('sk-ant-')) {
      try {
        const messages = [
          ...conversationHistory.slice(-10),
          { role: 'user', content: message }
        ];

        const response = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01'
          },
          body: JSON.stringify({
            model: 'claude-haiku-4-5-20251001',
            max_tokens: 600,
            system: SYSTEM_PROMPT,
            messages
          })
        });

        if (response.ok) {
          const data = await response.json();
          const reply = data.content[0]?.text || getLocalResponse(message);
          return res.json({ success: true, reply, source: 'claude' });
        }
      } catch (apiErr) {
        console.log('Claude API unavailable, using local engine');
      }
    }

    const reply = getLocalResponse(message);
    res.json({ success: true, reply, source: 'local' });

  } catch (error) {
    console.error('Chatbot error:', error.message);
    const reply = getLocalResponse(req.body.message || '');
    res.json({ success: true, reply, source: 'local' });
  }
};

// @desc    Get suggested questions
// @route   GET /api/chatbot/suggestions
// @access  Private
exports.getSuggestedQuestions = async (req, res) => {
  const suggestions = [
    "How can I improve my CGPA this semester?",
    "What are the best strategies to clear backlogs?",
    "How do I maintain good attendance consistently?",
    "Share tips for preparing for final exams.",
    "How does my performance cluster affect my career?",
    "What study techniques work best for technical subjects?",
    "How to manage stress during exam season?",
    "How can I move from Cluster C to Cluster B?"
  ];
  res.json({ success: true, suggestions });
};