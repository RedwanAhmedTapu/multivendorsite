// components/auth/LoginModal.tsx
"use client";

import { useState, useEffect } from "react";
import { X, Mail, Phone, Lock, Eye, EyeOff, AlertCircle, CheckCircle } from "lucide-react";
import { useLoginMutation } from "@/features/authApi";
import { useDispatch } from "react-redux";
import { setCredentials as setReduxCredentials } from "@/features/authSlice";
import { useRouter } from "next/navigation";
import MfaChallengeModal from "@/components/auth/MfaChallengeModal";
import { normalizeBdPhone, isValidBdPhone, digitsOnly } from "@/lib/phone";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess?: () => void;
  redirectPath?: string;
  message?: string;
}

export function LoginModal({ 
  isOpen, 
  onClose, 
  onLoginSuccess, 
  redirectPath,
  message 
}: LoginModalProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [useEmail, setUseEmail] = useState(true);
  const [credentials, setCredentials] = useState({
    email: "",
    phone: "",
    password: "",
  });
  const [phoneError, setPhoneError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [mfaChallenge, setMfaChallenge] = useState<{
    challengeId: string;
    enrollmentRequired: boolean;
  } | null>(null);

  const dispatch = useDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const router = useRouter();

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setCredentials({ email: "", phone: "", password: "" });
      setError("");
      setSuccess("");
      setPhoneError("");
      setMfaChallenge(null);
    }
  }, [isOpen]);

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

    // Clear errors when user starts typing
    if (error) setError("");
  };

  const handlePhoneBlur = () => {
    if (credentials.phone && credentials.phone.length > 0) {
      validatePhoneNumber(credentials.phone);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      // Submit only the ACTIVE tab's identifier — the inactive field is
      // cleared on tab switch, and the payload below never sends both.
      let canonicalPhone: string | null = null;
      if (useEmail) {
        if (!credentials.email) {
          setError("Please enter your email address");
          return;
        }
      } else {
        canonicalPhone = normalizeBdPhone(credentials.phone);
        if (!canonicalPhone) {
          setError("Please enter a valid Bangladeshi mobile number (e.g. 01XXXXXXXXX)");
          return;
        }
      }

      if (!credentials.password) {
        setError("Please enter your password");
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
      setError(error.data?.message || error.message || "Unable to sign in. Please try again.");
    }
  };

  // Shared post-authentication handler (direct login or after MFA verify).
  const completeLogin = (response: any) => {
    dispatch(
      setReduxCredentials({
        user: response.user,
        accessToken: response.accessToken || "",
      })
    );

    setSuccess("Login successful! Redirecting...");

    // Call success callback if provided
    if (onLoginSuccess) {
      onLoginSuccess();
    }

    // Close modal after successful login
    setTimeout(() => {
      onClose();

      // Redirect if path provided
      if (redirectPath) {
        router.push(redirectPath);
      } else {
        // Role-based navigation
        const userRole = response.user?.role;

        if (userRole === "CUSTOMER") {
          router.push(`/user-dashboard`);
        } else if (userRole === "VENDOR") {
          router.push("/vendor-dashboard");
        } else if (userRole === "ADMIN") {
          router.push("/admin-dashboard");
        } else if (userRole === "EMPLOYEE") {
          // Employees have no standalone dashboard — send them to their HR
          // self-service page on the side their account belongs to.
          router.push(
            response.user?.employee?.vendorId
              ? "/vendor-dashboard/hrm/my-profile"
              : "/admin-dashboard/employees/hrm/my-profile"
          );
        } else {
          router.push("/dashboard");
        }
      }
    }, 1500);
  };

  if (!isOpen) return null;

  if (mfaChallenge) {
    return (
      <MfaChallengeModal
        challengeId={mfaChallenge.challengeId}
        enrollmentRequired={mfaChallenge.enrollmentRequired}
        onSuccess={(response) => {
          setMfaChallenge(null);
          completeLogin(response);
        }}
        onCancel={() => setMfaChallenge(null)}
        showError={(_title, message) => {
          setMfaChallenge(null);
          setError(message);
        }}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="relative max-w-md w-full mx-4 bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Welcome Back</h2>
              <p className="text-sm text-gray-600 mt-1">
                {message || "Sign in to continue"}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Login Form */}
        <div className="p-6">
          {/* Login Method Toggle */}
          <div className="flex bg-gray-100 rounded-lg p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setUseEmail(true);
                // Clear the inactive identifier so a stale value can never
                // be submitted alongside the active tab's field.
                setCredentials(prev => ({ ...prev, phone: "" }));
                setPhoneError("");
                setError("");
              }}
              className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all ${
                useEmail
                  ? "bg-white shadow-sm text-primary"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Mail size={16} />
                Email
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setUseEmail(false);
                setCredentials(prev => ({ ...prev, email: "" }));
                setPhoneError("");
                setError("");
              }}
              className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all ${
                !useEmail
                  ? "bg-white shadow-sm text-primary"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Phone size={16} />
                Phone
              </div>
            </button>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg flex items-start gap-2">
              <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-green-700">{success}</p>
            </div>
          )}

          {/* Email Login Form */}
          {useEmail ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <input
                    type="email"
                    name="email"
                    placeholder="john.doe@example.com"
                    value={credentials.email}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-colors"
                    disabled={isLoading}
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="••••••••"
                    value={credentials.password}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-colors pr-12"
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={isLoading}
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-primary hover:bg-primary text-white font-semibold py-3 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2"
              >
                {isLoading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Signing in...
                  </div>
                ) : (
                  "Sign In"
                )}
              </button>
            </form>
          ) : (
            /* Phone Login Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Phone Number
                </label>
                <div className={`flex items-center border rounded-lg transition-colors ${
                  phoneError ? 'border-red-500' : 'border-gray-300 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary'
                }`}>
                  <span className="px-3 py-3 text-gray-600 border-r border-gray-300">
                    +880
                  </span>
                  <input
                    type="tel"
                    name="phone"
                    placeholder="1XXXXXXXXX or 01XXXXXXXXX"
                    value={credentials.phone}
                    onChange={handleInputChange}
                    onBlur={handlePhoneBlur}
                    className="flex-1 px-3 py-3 outline-none bg-transparent"
                    disabled={isLoading}
                    inputMode="numeric"
                    autoFocus
                  />
                </div>
                {phoneError && (
                  <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {phoneError}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="••••••••"
                    value={credentials.password}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-colors pr-12"
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={isLoading}
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !!phoneError}
                className="w-full bg-primary hover:bg-primary text-white font-semibold py-3 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2"
              >
                {isLoading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Signing in...
                  </div>
                ) : (
                  "Sign In"
                )}
              </button>
            </form>
          )}

          {/* Sign Up Link */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Don't have an account?{" "}
              <button
                onClick={() => {
                  onClose();
                  router.push("/register");
                }}
                className="text-primary font-semibold hover:underline"
              >
                Sign up
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}