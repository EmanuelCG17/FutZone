"""
Servicio de correo para enviar notificaciones del sistema.
"""
import os
import resend
from typing import Optional
from pathlib import Path
from app.core.config import settings

# Initialize Resend API Key
resend.api_key = "re_8mrh5Wst_FQTr6TsjHHYNBJmqPxBn5vk5"

class EmailService:
    """Clase para gestionar el envío de correos electrónicos profesionales."""
    
    def __init__(
        self,
        smtp_host: str = settings.SMTP_HOST,
        smtp_port: int = settings.SMTP_PORT,
        smtp_user: Optional[str] = settings.SMTP_USER,
        smtp_password: Optional[str] = settings.SMTP_PASSWORD
    ):
        # We keep the init signature same so we don't break other files calling EmailService()
        self.base_dir = Path(__file__).resolve().parent.parent.parent.parent

    def _get_template(self, title: str, content: str, cta_text: Optional[str] = None, cta_link: Optional[str] = None) -> str:
        """
        Genera una plantilla HTML a prueba de balas (Bulletproof) garantizada para funcionar en Outlook, Gmail y iOS Mail.
        """
        cta_html = ""
        if cta_text and cta_link:
            cta_html = f"""
            <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top: 30px; margin-bottom: 30px;">
                <tr>
                    <td align="center">
                        <table border="0" cellspacing="0" cellpadding="0">
                            <tr>
                                <td align="center" style="border-radius: 8px;" bgcolor="#0077ff">
                                    <a href="{cta_link}" target="_blank" style="font-size: 16px; font-family: Helvetica, Arial, sans-serif; color: #ffffff; text-decoration: none; border-radius: 8px; padding: 15px 35px; border: 1px solid #0077ff; display: inline-block; font-weight: bold;">{cta_text}</a>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>
            """

        return f"""
        <!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
        <html xmlns="http://www.w3.org/1999/xhtml">
        <head>
            <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
            <title>{title}</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #f4f4f4; font-family: Helvetica, Arial, sans-serif;">
            <table border="0" cellpadding="0" cellspacing="0" width="100%" style="table-layout: fixed; background-color: #f4f4f4; padding: 20px 0;">
                <tr>
                    <td align="center">
                        <!-- Cajas principales -->
                        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.1);">
                            
                            <!-- Cabecera / Logo -->
                            <tr>
                                <td align="center" bgcolor="#020c1b" style="padding: 30px 20px;">
                                    <a href="https://futzone.site" target="_blank" style="text-decoration: none;">
                                        <img src="https://futzone.site/img/logo.png" alt="FutZone" width="180" border="0" style="display: block; width: 100%; max-width: 180px; font-family: Helvetica, sans-serif; color: #ffffff; font-size: 24px; font-weight: bold; text-align: center;" />
                                    </a>
                                </td>
                            </tr>
                            
                            <!-- Contenido Principal -->
                            <tr>
                                <td bgcolor="#ffffff" style="padding: 40px 30px; font-family: Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.6; color: #333333;">
                                    <h2 style="color: #0077ff; margin-top: 0; font-size: 24px;">{title}</h2>
                                    {content}
                                    {cta_html}
                                </td>
                            </tr>
                            
                            <!-- Footer -->
                            <tr>
                                <td align="center" bgcolor="#020c1b" style="padding: 20px; font-family: Helvetica, Arial, sans-serif; font-size: 13px; color: #8892b0;">
                                    <p style="margin: 0;">© 2026 FutZone. Revolucionando la gestión deportiva.</p>
                                </td>
                            </tr>
                            
                        </table>
                    </td>
                </tr>
            </table>
        </body>
        </html>
        """

    def _send(self, to_email: str, subject: str, html_content: str) -> bool:
        """Envía el correo a través de la API de Resend por HTTP (evita bloqueos SMTP)"""
        print(f"[RESEND API] Preparing to send to: {to_email}")
        try:
            params: resend.Emails.SendParams = {
                # Now that the domain is verified, we can send from our custom domain
                "from": "Avisos FutZone <notificaciones@futzone.site>",
                "to": [to_email],
                "reply_to": "avisosfutzone@gmail.com",
                "subject": subject,
                "html": html_content,
            }
            
            email = resend.Emails.send(params)
            print(f"SUCCESS: Email sent via Resend API. ID: {email.get('id')}")
            return True
        except Exception as e:
            print(f"ERROR: Resend API Error for {to_email}: {type(e).__name__}: {str(e)}")
            import traceback
            traceback.print_exc()
            return False

    def send_welcome_email(self, to_email: str, user_name: str, user_role: str) -> bool:
        """Send a professional welcome email"""
        role_names = {
            "admin": "Administrador",
            "organizer": "Organizador",
            "team": "Representante de Equipo",
            "player": "Jugador",
            "referee": "Árbitro"
        }
        role_display = role_names.get(user_role, user_role)
        
        content = f"""
        <p>¡Hola <strong>{user_name}</strong>!</p>
        <p>Es un honor tenerte en nuestra comunidad. Tu cuenta ha sido activada con éxito.</p>
        <p><strong>Tu rol:</strong> <span style="color: #00d2ff; font-weight: bold;">{role_display}</span></p>
        <p>Explora torneos, gestiona tu equipo o sigue las estadísticas en tiempo real.</p>
        """
        
        html = self._get_template(
            title=f"¡Bienvenid@ a FutZone!",
            content=content,
            cta_text="IR AL DASHBOARD",
            cta_link="https://futzone.site/login.html"
        )
        
        return self._send(to_email, "¡Bienvenid@ a FutZone! ⚽", html)

    def send_password_reset_email(self, to_email: str, token: str) -> bool:
        """Send a password reset email"""
        reset_link = f"https://futzone.site/reset-password.html?token={token}"
        
        content = f"""
        <p>Has solicitado restablecer tu contraseña en FutZone.</p>
        <p>Si no has sido tú, por favor ignora este correo. De lo contrario, haz clic en el botón de abajo para continuar:</p>
        """
        
        html = self._get_template(
            title="Recuperación de Contraseña",
            content=content,
            cta_text="RESTABLECER CONTRASEÑA",
            cta_link=reset_link
        )
        
        return self._send(to_email, "Recuperación de Contraseña - FutZone ⚽", html)

    def send_tournament_registration_email(self, to_email: str, organizer_name: str, team_name: str, tournament_name: str) -> bool:
        """Notify organizer about a new team registration"""
        content = f"""
        <p>Hola <strong>{organizer_name}</strong>,</p>
        <p>Te informamos que el equipo <strong>{team_name}</strong> se ha inscrito en tu torneo <strong>{tournament_name}</strong>.</p>
        <p>Puedes revisar los detalles del equipo en tu panel de administración.</p>
        """
        
        html = self._get_template(
            title="¡Nuevo Equipo Inscrito!",
            content=content,
            cta_text="VER TORNEO",
            cta_link="https://futzone.site/admin-tournaments.html"
        )
        
        return self._send(to_email, f"Nuevo Equipo en {tournament_name} 🏆", html)

    def send_match_assignment_email(self, to_email: str, referee_name: str, match_info: str) -> bool:
        """Notify referee about a new match assignment"""
        content = f"""
        <p>Hola <strong>{referee_name}</strong>,</p>
        <p>Has sido asignado para arbitrar el siguiente partido:</p>
        <p style="background: #f0f7ff; padding: 15px; border-left: 4px solid #0077ff; border-radius: 4px;">
            <strong>{match_info}</strong>
        </p>
        <p>Por favor, asegúrate de estar presente con tiempo de antelación.</p>
        """
        
        html = self._get_template(
            title="Nueva Asignación de Arbitraje",
            content=content,
            cta_text="VER MIS PARTIDOS",
            cta_link="https://futzone.site/referee-matches.html"
        )
        
        return self._send(to_email, "Nueva Asignación de Partido", html)

    def send_application_status_email(self, to_email: str, player_name: str, team_name: str, status: str) -> bool:
        """Notify player about their application status"""
        is_accepted = status == "accepted"
        status_text = "ACEPTADA" if is_accepted else "RECHAZADA"
        color = "#28a745" if is_accepted else "#dc3545"
        
        content = f"""
        <p>Hola <strong>{player_name}</strong>,</p>
        <p>Tu solicitud para unirte al equipo <strong>{team_name}</strong> ha sido:</p>
        <h3 style="color: {color}; text-align: center;">{status_text}</h3>
        <p>{'¡Bienvenido al equipo! Ahora formarás parte de su plantilla oficial.' if is_accepted else 'Lo sentimos, el equipo ha decidido no aceptar tu solicitud en este momento.'}</p>
        """
        
        html = self._get_template(
            title=f"Actualización de Solicitud: {team_name}",
            content=content,
            cta_text="VER MI EQUIPO" if is_accepted else "BUSCAR OTROS EQUIPOS",
            cta_link="https://futzone.site/player-profile.html" if is_accepted else "https://futzone.site/teams.html"
        )
        
        return self._send(to_email, f"Tu solicitud a {team_name} fue {status_text.lower()}", html)

    def send_invitation_email(self, to_email: str, player_name: str, team_name: str) -> bool:
        """Notify player about a new team invitation"""
        content = f"""
        <p>Hola <strong>{player_name}</strong>,</p>
        <p>El equipo <strong>{team_name}</strong> está interesado en ti y te ha enviado una <strong>Invitación Oficial</strong> para que te unas a sus filas.</p>
        <p>Esta es tu oportunidad de demostrar tu talento en el campo. ¡Revisa la invitación en tu panel de FutZone!</p>
        """
        
        html = self._get_template(
            title="¡Has recibido una Invitación!",
            content=content,
            cta_text="VER INVITACIÓN",
            cta_link="https://futzone.site/notifications.html"
        )
        
        return self._send(to_email, f"Invitación Oficial de {team_name} ⚽", html)

# Instancia global del servicio de correo
email_service = EmailService()
