"use client";

import { useState, useEffect } from "react";
import { Eye, EyeOff, Mail, Phone, Lock, ShoppingCart, X, AlertCircle, CheckCircle, Fingerprint } from "lucide-react";
import Link from "next/link";
import { useLoginMutation, useWebauthnLoginOptionsMutation, useWebauthnLoginVerifyMutation } from "@/features/authApi";
import { useDispatch } from "react-redux";
import { setCredentials as setReduxCredentials } from "@/features/authSlice";
import SocialAuth from "@/components/sociallogin/SocialAuth";
import { useRouter } from "next/navigation";
import ForgotPasswordModal from "@/components/auth/ForgotPasswordModal";
import MfaChallengeModal from "@/components/auth/MfaChallengeModal";
import type { AuthResponse } from "@/features/authApi";
import { normalizeBdPhone, isValidBdPhone, digitsOnly } from "@/lib/phone";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";

// Beautiful Alert Dialog Component
interface AlertDialogProps {
  isOpen: boolean;
  type: 'success' | 'error' | 'warning';
  title: string;
  message: string;
  onClose: () => void;
}

const AlertDialog: React.FC<AlertDialogProps> = ({ isOpen, type, title, message, onClose }) => {
  if (!isOpen) return null;

  const getIcon = () => {
    switch (type) {
      case 'success':
        return <CheckCircle className="w-6 h-6 text-green-500" />;
      case 'error':
        return <AlertCircle className="w-6 h-6 text-red-500" />;
      case 'warning':
        return <AlertCircle className="w-6 h-6 text-yellow-500" />;
      default:
        return <AlertCircle className="w-6 h-6 text-blue-500" />;
    }
  };

  const getBackgroundColor = () => {
    switch (type) {
      case 'success':
        return 'bg-green-50 border-green-200';
      case 'error':
        return 'bg-red-50 border-red-200';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200';
      default:
        return 'bg-blue-50 border-blue-200';
    }
  };

  const getTextColor = () => {
    switch (type) {
      case 'success':
        return 'text-green-800';
      case 'error':
        return 'text-red-800';
      case 'warning':
        return 'text-yellow-800';
      default:
        return 'text-blue-800';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm transition-all duration-300">
      <div className={`relative max-w-md w-full mx-4 p-6 rounded-2xl shadow-2xl transform transition-all duration-300 scale-100 ${getBackgroundColor()} border-2`}>
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-full hover:bg-white/20 transition-colors"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>

        <div className="flex items-start space-x-4">
          <div className="flex-shrink-0">
            {getIcon()}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className={`text-lg font-semibold ${getTextColor()} mb-2`}>
              {title}
            </h3>
            <p className={`text-sm ${getTextColor()} opacity-90 leading-relaxed`}>
              {message}
            </p>
          </div>
        </div>

        <div className="flex justify-end mt-6">
          <button
            onClick={onClose}
            className={`px-6 py-2 rounded-lg font-medium text-white transition-all hover:shadow-lg ${
              type === 'success' 
                ? 'bg-green-500 hover:bg-green-600' 
                : type === 'error'
                ? 'bg-red-500 hover:bg-red-600'
                : 'bg-yellow-500 hover:bg-yellow-600'
            }`}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};

const useAlert = () => {
  const [alert, setAlert] = useState<{
    isOpen: boolean;
    type: 'success' | 'error' | 'warning';
    title: string;
    message: string;
  }>({
    isOpen: false,
    type: 'success',
    title: '',
    message: ''
  });

  const showAlert = (type: 'success' | 'error' | 'warning', title: string, message: string) => {
    setAlert({ isOpen: true, type, title, message });
  };

  const hideAlert = () => {
    setAlert(prev => ({ ...prev, isOpen: false }));
  };

  const AlertComponent = () => (
    <AlertDialog
      isOpen={alert.isOpen}
      type={alert.type}
      title={alert.title}
      message={alert.message}
      onClose={hideAlert}
    />
  );

  return { showAlert, hideAlert, AlertComponent };
};

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [useEmail, setUseEmail] = useState(true);
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);
  const [credentials, setCredentials] = useState({
    email: "",
    phone: "",
    password: "",
  });
  const [phoneError, setPhoneError] = useState("");

  // --------- WebAuthn state ---------
  const [passkeySupported, setPasskeySupported] = useState(false);
  const [isPasskeyLoading, setIsPasskeyLoading] = useState(false);

  // --------- MFA challenge state ---------
  const [mfaChallenge, setMfaChallenge] = useState<{
    challengeId: string;
    enrollmentRequired: boolean;
  } | null>(null);

  const { showAlert, AlertComponent } = useAlert();
  const dispatch = useDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const [getWebauthnOptions] = useWebauthnLoginOptionsMutation();
  const [verifyWebauthn] = useWebauthnLoginVerifyMutation();
  const router = useRouter();

  useEffect(() => {
    setPasskeySupported(browserSupportsWebAuthn());
  }, []);

  // Shared BD-mobile policy (src/lib/phone.ts): accepts 1XXXXXXXXX,
  // 01XXXXXXXXX, +880/880 forms; canonical is 01XXXXXXXXX.
  const validatePhoneNumber = (phone: string): boolean => {
    if (!phone) {
      setPhoneError("");
      return false;
    }
    if (isValidBdPhone(phone)) {
      setPhoneError("");
      return true;
    }
    setPhoneError("Enter a valid Bangladeshi mobile number (e.g. 01XXXXXXXXX)");
    return false;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    if (name === 'phone') {
      // Digits only, no truncation — validity is decided by the normalizer.
      const numbersOnly = digitsOnly(value);
      setCredentials(prev => ({
        ...prev,
        [name]: numbersOnly,
      }));

      if (numbersOnly.length === 0) {
        setPhoneError("");
      } else if (numbersOnly.length > 11) {
        setPhoneError("Phone number is too long");
      } else if (numbersOnly.length === 11 && !isValidBdPhone(numbersOnly)) {
        setPhoneError("Enter a valid Bangladeshi mobile number (e.g. 01XXXXXXXXX)");
      } else {
        setPhoneError("");
      }
    } else {
      setCredentials(prev => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  const handlePhoneBlur = () => {
    if (credentials.phone && credentials.phone.length > 0) {
      validatePhoneNumber(credentials.phone);
    }
  };

  const redirectByRole = (role?: string, userId?: string, employeeVendorId?: string | null) => {
    setTimeout(() => {
      if (role === "CUSTOMER") {
        router.push(`/user-dashboard`);
      } else if (role === "VENDOR") {
        router.push("/vendor-dashboard");
      } else if (role === "ADMIN") {
        router.push("/admin-dashboard");
      } else if (role === "EMPLOYEE") {
        // Employees have no standalone dashboard — send them to their HR
        // self-service page on the side their account belongs to
        // (vendorId set = a vendor's staff, otherwise platform staff).
        router.push(
          employeeVendorId
            ? "/vendor-dashboard/hrm/my-profile"
            : "/admin-dashboard/employees/hrm/my-profile"
        );
      } else {
        router.push("/dashboard");
      }
    }, 2000);
  };

  // Shared post-authentication handler (direct login or after MFA verify).
  const completeLogin = (response: AuthResponse) => {
    dispatch(
      setReduxCredentials({
        user: response.user,
        accessToken: response.accessToken || "",
      })
    );
    showAlert('success', 'Login Successful', 'Welcome back! Redirecting to your dashboard...');
    redirectByRole(response.user?.role, response.user?.id, response.user?.employee?.vendorId ?? null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      // Submit only the ACTIVE tab's identifier — the inactive field is
      // cleared on tab switch, and the payload below never sends both.
      let canonicalPhone: string | null = null;
      if (useEmail) {
        if (!credentials.email) {
          showAlert('error', 'Missing Email', 'Please enter your email address');
          return;
        }
      } else {
        canonicalPhone = normalizeBdPhone(credentials.phone);
        if (!canonicalPhone) {
          showAlert('error', 'Invalid Phone Number', 'Please enter a valid Bangladeshi mobile number (e.g. 01XXXXXXXXX)');
          return;
        }
      }

      if (!credentials.password) {
        showAlert('error', 'Missing Password', 'Please enter your password');
        return;
      }

      const response = await login({
        email: useEmail ? credentials.email : undefined,
        phone: canonicalPhone ?? undefined,
        password: credentials.password,
      }).unwrap();

      // MFA gate: a protected account returns a challenge instead of tokens.
      if (response.mfaRequired && response.challengeId) {
        setMfaChallenge({
          challengeId: response.challengeId,
          enrollmentRequired: !!response.enrollmentRequired,
        });
        return;
      }

      completeLogin(response);

    } catch (error: any) {
      showAlert('error', 'Login Failed', error.data?.message || error.message || "Unable to sign in. Please try again.");
    }
  };

  // --------- WebAuthn: passkey login (device PIN / fingerprint / Face ID) ---------
  const handlePasskeyLogin = async () => {
    setIsPasskeyLoading(true);
    try {
      // No email/phone passed → fully discoverable flow: browser shows
      // whichever saved passkeys match this site
      const { challengeId, options } = await getWebauthnOptions().unwrap();

      // Triggers the OS-level PIN/fingerprint/Face ID prompt
      const credentialResponse = await startAuthentication({ optionsJSON: options });

      const response = await verifyWebauthn({ challengeId, response: credentialResponse }).unwrap();

      // MFA gate (D3): passkey login follows the same challenge flow.
      if (response.mfaRequired && response.challengeId) {
        setMfaChallenge({
          challengeId: response.challengeId,
          enrollmentRequired: !!response.enrollmentRequired,
        });
        return;
      }

      completeLogin(response);

    } catch (error: any) {
      // User cancelling the OS prompt throws NotAllowedError — treat quietly
      if (error?.name === "NotAllowedError") {
        // no alert needed, user just backed out of the prompt
      } else {
        showAlert(
          'error',
          'Passkey Sign-In Failed',
          error.data?.message || error.message || "Couldn't sign in with your device. Try your password instead."
        );
      }
    } finally {
      setIsPasskeyLoading(false);
    }
  };

  const handleForgotPassword = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsForgotPasswordOpen(true);
  };

  const handleSocialLoginSuccess = () => {
    showAlert('success', 'Welcome!', 'Successfully signed in with social account.');
    setTimeout(() => {
      router.push("/dashboard");
    }, 1500);
  };

  const handleForgotPasswordSuccess = (message: string) => {
    showAlert('success', 'Password Reset', message);
  };

  const anyLoading = isLoading || isPasskeyLoading;

  return (
    <>
      <div className="min-h-screen w-full flex bg-gradient-to-br from-gray-50 to-primary-tint">
        {/* Left Side */}
        <div className="hidden lg:flex lg:w-2/5 xl:w-1/2 bg-gradient-to-br from-primary via-primary-hover to-primary-hover items-center justify-center p-6 relative overflow-hidden">
          <div className="max-w-md w-full relative z-10 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-white rounded-2xl mb-4 shadow-2xl">
              <ShoppingCart className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">FinixMart</h1>
            <p className="text-[#EAF5FF]">Welcome back to your marketplace</p>
          </div>
        </div>

        {/* Right Side - Login Form */}
        <div className="w-full lg:w-3/5 xl:w-1/2 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-md">
            {/* Mobile Brand */}
            <div className="lg:hidden text-center mb-6">
              <div className="inline-flex items-center justify-center w-12 h-12 bg-primary rounded-xl mb-2">
                <ShoppingCart className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-xl font-bold text-primary">FinixMart</h1>
            </div>

            {/* Header */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-3">
                <h1 className="text-lg font-bold text-primary hidden lg:block">
                  FinixMart
                </h1>
                <div className="text-xs text-gray-600 mx-auto md:ml-auto">
                  Don't have an account?{" "}
                  <Link href="/register" passHref>
                    <button className="text-primary font-semibold hover:underline cursor-pointer">
                      Sign up
                    </button>
                  </Link>
                </div>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                Welcome Back
              </h2>
              <p className="text-xs text-gray-600 mt-1">
                Sign in to access your account
              </p>
            </div>

            {/* Passkey Quick Sign-In — shown first, above the password form */}
            {passkeySupported && (
              <div className="mb-4">
                <button
                  type="button"
                  onClick={handlePasskeyLogin}
                  disabled={anyLoading}
                  className="w-full flex items-center justify-center gap-2 border-2 border-primary text-primary text-sm font-semibold py-2.5 rounded-lg transition-all duration-200 hover:bg-primary-tint disabled:opacity-50 active:scale-[0.98]"
                >
                  {isPasskeyLoading ? (
                    <>
                      <div className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      Waiting for device...
                    </>
                  ) : (
                    <>
                      <Fingerprint size={16} />
                      Sign in with device PIN / Fingerprint / Face ID
                    </>
                  )}
                </button>

                <div className="relative mt-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-gray-300"></div>
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="px-2 bg-gray-50 text-gray-500">
                      Or sign in with password
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Login Method Toggle */}
            <div className="flex bg-gray-100 rounded-lg p-1 mb-4">
              <button
                type="button"
                onClick={() => {
                  setUseEmail(true);
                  // Clear the inactive identifier so a stale value can never
                  // be submitted alongside the active tab's field.
                  setCredentials(prev => ({ ...prev, phone: "" }));
                  setPhoneError("");
                }}
                className={`flex-1 py-2 px-3 rounded-md text-xs font-medium transition-all ${
                  useEmail
                    ? "bg-white shadow-sm text-primary"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <Mail size={14} />
                  Email
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUseEmail(false);
                  setCredentials(prev => ({ ...prev, email: "" }));
                  setPhoneError("");
                }}
                className={`flex-1 py-2 px-3 rounded-md text-xs font-medium transition-all ${
                  !useEmail
                    ? "bg-white shadow-sm text-primary"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <Phone size={14} />
                  Phone
                </div>
              </button>
            </div>

            {/* Email Login */}
            {useEmail && (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      name="email"
                      placeholder="john.doe@example.com"
                      value={credentials.email}
                      onChange={handleInputChange}
                      className="w-full px-0 py-2 text-sm border-0 border-b-2 border-gray-300 focus:border-primary focus:ring-0 outline-none transition-colors bg-transparent disabled:opacity-50"
                      disabled={anyLoading}
                    />
                    <span className="absolute right-0 bottom-2 text-gray-400 text-xs">
                      @
                    </span>
                  </div>
                </div>

                <PasswordField
                  showPassword={showPassword}
                  setShowPassword={setShowPassword}
                  value={credentials.password}
                  onChange={handleInputChange}
                  isLoading={anyLoading}
                />

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="remember"
                      className="w-3 h-3 text-primary border-gray-300 rounded focus:ring-primary disabled:opacity-50"
                      disabled={anyLoading}
                    />
                    <label
                      htmlFor="remember"
                      className="ml-1 text-xs text-gray-700"
                    >
                      Remember me
                    </label>
                  </div>
                  <button
                    onClick={handleForgotPassword}
                    className="text-xs text-primary hover:text-primary font-medium disabled:opacity-50"
                    disabled={anyLoading}
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={anyLoading}
                  className="w-full bg-gradient-to-r from-primary to-primary-hover hover:from-primary-hover hover:to-primary-hover text-white text-sm font-semibold py-2.5 rounded-lg transition-all duration-200 disabled:opacity-50 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg hover:shadow-xl mt-3 flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    "Sign In"
                  )}
                </button>
              </form>
            )}

            {/* Phone Login */}
            {!useEmail && (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Phone Number
                  </label>
                  <div className={`flex items-end border-b-2 transition-colors ${
                    phoneError ? 'border-red-500' : 'border-gray-300 focus-within:border-primary'
                  }`}>
                    <span className="text-xs text-gray-600 pb-2 pr-2">
                      🇧🇩 +880
                    </span>
                    <input
                      type="tel"
                      name="phone"
                      placeholder="1XXXXXXXXX or 01XXXXXXXXX"
                      value={credentials.phone}
                      onChange={handleInputChange}
                      onBlur={handlePhoneBlur}
                      className="flex-1 px-0 py-2 text-sm border-0 focus:ring-0 outline-none bg-transparent disabled:opacity-50"
                      disabled={anyLoading}
                      inputMode="numeric"
                    />
                  </div>
                  {phoneError && (
                    <div className="flex items-center mt-1 space-x-1">
                      <AlertCircle className="w-3 h-3 text-red-500" />
                      <span className="text-xs text-red-500">{phoneError}</span>
                    </div>
                  )}
                  {!phoneError && credentials.phone.length > 0 && isValidBdPhone(credentials.phone) && (
                    <div className="flex items-center mt-1 space-x-1">
                      <CheckCircle className="w-3 h-3 text-green-500" />
                      <span className="text-xs text-green-500">Valid phone number</span>
                    </div>
                  )}
                </div>

                <PasswordField
                  showPassword={showPassword}
                  setShowPassword={setShowPassword}
                  value={credentials.password}
                  onChange={handleInputChange}
                  isLoading={anyLoading}
                />

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="remember-phone"
                      className="w-3 h-3 text-primary border-gray-300 rounded focus:ring-primary disabled:opacity-50"
                      disabled={anyLoading}
                    />
                    <label
                      htmlFor="remember-phone"
                      className="ml-1 text-xs text-gray-700"
                    >
                      Remember me
                    </label>
                  </div>
                  <button
                    onClick={handleForgotPassword}
                    className="text-xs text-primary hover:text-primary font-medium disabled:opacity-50"
                    disabled={anyLoading}
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={anyLoading || !!phoneError}
                  className="w-full bg-gradient-to-r from-primary to-primary-hover hover:from-primary-hover hover:to-primary-hover text-white text-sm font-semibold py-2.5 rounded-lg transition-all duration-200 disabled:opacity-50 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg hover:shadow-xl mt-3 flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    "Sign In"
                  )}
                </button>
              </form>
            )}

            {/* Social Login */}
            <div className="mt-4">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300"></div>
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-2 bg-transparent text-gray-500">
                    Or continue with
                  </span>
                </div>
              </div>

              <SocialAuth
                enableOneTap={true}
                onSuccess={handleSocialLoginSuccess}
                onMfaRequired={(challengeId, enrollmentRequired) =>
                  setMfaChallenge({ challengeId, enrollmentRequired })
                }
              />
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <ForgotPasswordModal
        isOpen={isForgotPasswordOpen}
        onClose={() => setIsForgotPasswordOpen(false)}
        onSuccess={handleForgotPasswordSuccess}
      />

      {/* MFA Challenge Modal */}
      {mfaChallenge && (
        <MfaChallengeModal
          challengeId={mfaChallenge.challengeId}
          enrollmentRequired={mfaChallenge.enrollmentRequired}
          onSuccess={(response) => {
            setMfaChallenge(null);
            completeLogin(response);
          }}
          onCancel={() => setMfaChallenge(null)}
          showError={(title, message) => showAlert('error', title, message)}
        />
      )}

      {/* Beautiful Alert Dialog */}
      <AlertComponent />
    </>
  );
}

// Password Field Component
interface PasswordFieldProps {
  showPassword: boolean;
  setShowPassword: (show: boolean) => void;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isLoading?: boolean;
}

function PasswordField({
  showPassword,
  setShowPassword,
  value,
  onChange,
  isLoading = false
}: PasswordFieldProps) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-700 mb-1">
        Password
      </label>
      <div className="relative">
        <input
          type={showPassword ? "text" : "password"}
          name="password"
          placeholder="••••••••"
          value={value}
          onChange={onChange}
          className="w-full px-0 py-2 pr-6 text-sm border-0 border-b-2 border-gray-300 focus:border-primary focus:ring-0 outline-none transition-colors bg-transparent disabled:opacity-50"
          disabled={isLoading}
        />
        <button
          type="button"
          className="absolute right-0 bottom-2 text-gray-400 hover:text-gray-600 disabled:opacity-50"
          onClick={() => setShowPassword(!showPassword)}
          disabled={isLoading}
        >
          {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>
    </div>
  );
}