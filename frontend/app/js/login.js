// ALTF4 — login / register page logic.
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const msg = $('msg');
    const embedded = new URLSearchParams(window.location.search).get('embed') === '1';
    const urlParams = new URLSearchParams(window.location.search);
    let isPasswordRecovery =
        urlParams.get('mode') === 'recovery' ||
        new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery';

    document.querySelectorAll('[data-password-toggle]').forEach((button) => {
        button.addEventListener('click', () => {
            const input = $(button.dataset.passwordToggle);
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            button.textContent = show ? 'Hide' : 'Show';
            button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
            button.setAttribute('aria-pressed', String(show));
            input.focus();
        });
    });

    function goToDashboard(role) {
        const destination = embedded ? window.top : window;
        const page = ALT.isStaff(role) ? 'dashboard.html' : 'history.html';
        destination.location.replace(page);
    }

    async function routeSignedInUser(userId) {
        const profile = await ALT.getMyProfile(userId);
        if (!profile) {
            await ALT.signOut('local');
            showMessage('This account is no longer available. You can log in or register again.');
            return false;
        }
        goToDashboard(profile.role);
        return true;
    }

    function showMessage(text, kind) {
        // textContent (not innerHTML) so server text can never inject markup.
        msg.textContent = text;
        msg.className = 'text-xs p-3 mb-4 border ' + (kind === 'ok'
            ? 'border-green-700 text-green-400 bg-green-950/30'
            : 'border-red-700 text-red-400 bg-red-950/30');
    }
    function clearMessage() {
        msg.className = 'hidden';
        msg.textContent = '';
    }

    function setTab(which) {
        const isLogin = which === 'login';
        $('login-form').classList.toggle('hidden', !isLogin);
        $('register-form').classList.toggle('hidden', isLogin);
        $('forgot-password-form').classList.add('hidden');
        $('reset-password-form').classList.add('hidden');
        document.querySelector('.flex.border-b.border-zinc-800').classList.remove('hidden');
        $('tab-login').className = 'w-1/2 pb-2 text-center border-b-2 ' +
            (isLogin ? 'font-bold text-altRed border-altRed' : 'text-zinc-500 border-transparent');
        $('tab-register').className = 'w-1/2 pb-2 text-center border-b-2 ' +
            (isLogin ? 'text-zinc-500 border-transparent' : 'font-bold text-altRed border-altRed');
        clearMessage();
    }

    function showForgotPassword() {
        $('login-form').classList.add('hidden');
        $('register-form').classList.add('hidden');
        $('reset-password-form').classList.add('hidden');
        $('forgot-password-form').classList.remove('hidden');
        document.querySelector('.flex.border-b.border-zinc-800').classList.add('hidden');
        $('forgot-email').value = $('login-email').value.trim();
        clearMessage();
        $('forgot-email').focus();
    }

    function showPasswordReset() {
        $('login-form').classList.add('hidden');
        $('register-form').classList.add('hidden');
        $('forgot-password-form').classList.add('hidden');
        $('reset-password-form').classList.remove('hidden');
        document.querySelector('.flex.border-b.border-zinc-800').classList.add('hidden');
        clearMessage();
        showMessage('Choose a new password for your account.');
        $('reset-password').focus();
    }

    $('tab-login').addEventListener('click', () => setTab('login'));
    $('tab-register').addEventListener('click', () => setTab('register'));
    $('forgot-password-link').addEventListener('click', showForgotPassword);
    $('forgot-back').addEventListener('click', () => setTab('login'));
    setTab(urlParams.get('mode') === 'register' ? 'register' : 'login');

    // Already signed in? Skip the form.
    (async function checkExistingSession() {
        try {
            const { data, error } = await ALT.db.auth.getSession();
            if (error) {
                showMessage('Could not verify your session. ' + error.message);
                return;
            }
            if (isPasswordRecovery) {
                if (data.session) showPasswordReset();
                else showMessage('This password reset link is invalid or has expired.');
                return;
            }
            if (!data.session) return;

            await routeSignedInUser(data.session.user.id);
        } catch (err) {
            showMessage('Could not verify your account. ' + err.message);
        } finally {
            if (window.ALT_PAGE_LOADING) window.ALT_PAGE_LOADING.hide();
        }
    })();

    ALT.db.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') {
            isPasswordRecovery = true;
            showPasswordReset();
        }
    });

    $('forgot-password-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessage();
        const email = $('forgot-email').value.trim();
        if (!email) return showMessage('Enter your email address.');

        const btn = $('forgot-btn');
        btn.disabled = true;
        if (window.ALT_PAGE_LOADING) window.ALT_PAGE_LOADING.show('Sending reset link…');
        try {
            const redirectUrl = new URL('login.html', window.location.href);
            redirectUrl.searchParams.set('mode', 'recovery');
            if (embedded) redirectUrl.searchParams.set('embed', '1');

            const { error } = await ALT.db.auth.resetPasswordForEmail(email, {
                redirectTo: redirectUrl.href,
            });
            if (error) throw error;

            showMessage('If an account exists for that email, a password reset link has been sent.', 'ok');
            $('forgot-password-form').reset();
        } catch (err) {
            showMessage('Could not send the reset link. ' + err.message);
        } finally {
            btn.disabled = false;
            if (window.ALT_PAGE_LOADING) window.ALT_PAGE_LOADING.hide();
        }
    });

    $('reset-password-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessage();
        const password = $('reset-password').value;
        const confirmPassword = $('reset-password-confirm').value;

        if (password.length < 8) return showMessage('Password must be at least 8 characters.');
        if (password !== confirmPassword) return showMessage('Passwords do not match.');

        const btn = $('reset-password-btn');
        btn.disabled = true;
        if (window.ALT_PAGE_LOADING) window.ALT_PAGE_LOADING.show('Updating your password…');
        try {
            const { error } = await ALT.db.auth.updateUser({ password });
            if (error) throw error;

            await ALT.db.auth.signOut({ scope: 'local' });
            $('reset-password-form').reset();
            setTimeout(() => {
                setTab('login');
                showMessage('Password updated. You can now log in.', 'ok');
            }, 800);
        } catch (err) {
            showMessage('Could not update your password. ' + err.message);
        } finally {
            btn.disabled = false;
            if (window.ALT_PAGE_LOADING) window.ALT_PAGE_LOADING.hide();
        }
    });

    $('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessage();
        const email = $('login-email').value.trim();
        const password = $('login-password').value;
        if (!email || !password) return showMessage('Enter your email and password.');

        const btn = $('login-btn');
        btn.disabled = true;
        if (window.ALT_PAGE_LOADING) window.ALT_PAGE_LOADING.show('Signing in…');
        try {
            const { data, error } = await ALT.db.auth.signInWithPassword({ email, password });
            if (error) {
                const unconfirmed = /not confirmed/i.test(error.message);
                showMessage(unconfirmed
                    ? 'Please confirm your email first, then log in.'
                    : 'Incorrect email or password.');
                return;
            }
            await routeSignedInUser(data.user.id);
        } catch (err) {
            showMessage('Could not sign in. ' + err.message);
        } finally {
            btn.disabled = false;
            if (window.ALT_PAGE_LOADING) window.ALT_PAGE_LOADING.hide();
        }
    });

    $('register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessage();
        const full_name = $('reg-name').value.trim();
        const phone = $('reg-phone').value.trim();
        const email = $('reg-email').value.trim();
        const password = $('reg-password').value;

        if (!full_name || !phone || !email) return showMessage('Please fill in every field.');
        if (password.length < 8) return showMessage('Password must be at least 8 characters.');
        if (!$('reg-terms').checked) return showMessage('Please agree to the Terms and Conditions and acknowledge the Privacy Notice.');

        const btn = $('reg-btn');
        btn.disabled = true;
        if (window.ALT_PAGE_LOADING) window.ALT_PAGE_LOADING.show('Creating your account…');
        try {
            const { data, error } = await ALT.db.auth.signUp({
                email,
                password,
                options: {
                    data: { full_name, phone },
                    emailRedirectTo: new URL('login.html', window.location.href).href,
                },
            });
            if (error) {
                showMessage(error.message);
                return;
            }

            if (!data.session) {
                setTab('login');
                $('login-email').value = email;
                showMessage('Account created. Check your email to confirm it, then log in.', 'ok');
                return;
            }
            await routeSignedInUser(data.user.id);
        } catch (err) {
            showMessage('Could not create your account. ' + err.message);
        } finally {
            btn.disabled = false;
            if (window.ALT_PAGE_LOADING) window.ALT_PAGE_LOADING.hide();
        }
    });
})();
