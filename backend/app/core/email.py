"""
Servicio de correo para enviar notificaciones del sistema.
"""
import smtplib
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.image import MIMEImage
from typing import Optional
from pathlib import Path
from app.core.config import settings

class EmailService:
    """Clase para gestionar el envío de correos electrónicos profesionales."""
    
    def __init__(
        self,
        smtp_host: str = settings.SMTP_HOST,
        smtp_port: int = settings.SMTP_PORT,
        smtp_user: Optional[str] = settings.SMTP_USER,
        smtp_password: Optional[str] = settings.SMTP_PASSWORD
    ):
        self.smtp_host = smtp_host
        self.smtp_port = smtp_port
        self.smtp_user = smtp_user
        # Remove any spaces if entered manually in config or env
        self.smtp_password = smtp_password.replace(" ", "") if smtp_password else None
        
        # Calculate base directory (root of the project)
        # backend/app/core/email.py -> backend/app/core -> backend/app -> backend -> root
        self.base_dir = Path(__file__).resolve().parent.parent.parent.parent

    def _get_template(self, title: str, content: str, cta_text: Optional[str] = None, cta_link: Optional[str] = None) -> str:
        """
        Genera una plantilla HTML estandarizada para los correos.
        """
        cta_html = ""
        if cta_text and cta_link:
            cta_html = f"""
            <div style="text-align: center; margin: 30px 0;">
                <a href="{cta_link}" class="cta-button">{cta_text}</a>
            </div>
            """

        return f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                body {{ font-family: 'Segoe UI', Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 0; }}
                .container {{ max-width: 600px; margin: 40px auto; background: white; border-radius: 15px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.15); }}
                .header {{ background: #020c1b; padding: 40px 20px; text-align: center; }}
                .content {{ padding: 40px 30px; color: #333; line-height: 1.6; }}
                .cta-button {{ display: inline-block; background: linear-gradient(135deg, #00d2ff 0%, #0077ff 100%); color: white !important; padding: 18px 45px; text-decoration: none; border-radius: 30px; font-weight: bold; text-shadow: none; }}
                .footer {{ background: #020c1b; padding: 25px; text-align: center; color: #8892b0; font-size: 13px; }}
                h2 {{ color: #0077ff; margin-top: 0; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <img src="cid:logo" alt="FutZone Logo" style="max-width: 200px; height: auto;">
                </div>
                <div class="content">
                    <h2>{title}</h2>
                    {content}
                    {cta_html}
                </div>
                <div class="footer">
                    <p>© 2026 FutZone. Revolucionando la gestión deportiva.</p>
                </div>
            </div>
        </body>
        </html>
        """

    def _attach_logo(self, message: MIMEMultipart) -> None:
        """Helper para adjuntar el logo y configurar el CID"""
        # img/logo.png relativo a la raíz del proyecto
        logo_path = self.base_dir / "img" / "logo.png"
        
        # Fallback for dev environment hardcoded path if relative fails
        if not logo_path.exists():
             # Try absolute path from user's desktop as fallback
            logo_path = Path(r"c:/Users/57317/Desktop/Futzone/img/logo.png")

        if logo_path.exists():
            try:
                with open(logo_path, 'rb') as f:
                    img_data = f.read()
                    msgImage = MIMEImage(img_data)
                    msgImage.add_header('Content-ID', '<logo>')
                    msgImage.add_header('Content-Disposition', 'inline', filename='logo.png')
                    message.attach(msgImage)
            except Exception as e:
                print(f"Warning: Could not attach logo: {e}")
        else:
             print(f"Warning: Logo not found at {logo_path}")

    def _create_message(self, to_email: str, subject: str, html_content: str) -> MIMEMultipart:
        """Crea el objeto de mensaje de correo con encabezados estándar"""
        message = MIMEMultipart("related")
        message["Subject"] = subject
        message["From"] = f"FutZone <{self.smtp_user}>"
        message["To"] = to_email
        
        msgAlternative = MIMEMultipart('alternative')
        message.attach(msgAlternative)
        msgAlternative.attach(MIMEText(html_content, "html"))
        
        self._attach_logo(message)
        return message

    def _send(self, message: MIMEMultipart) -> bool:
        """Envía el mensaje vía SMTP usando la configuración cargada"""
        if not self.smtp_user or not self.smtp_password:
            print(f"[PREVIEW] Email would be sent to {message['To']}")
            return True
        try:
            # Use SMTP_SSL immediately (port 465) instead of SMTP + starttls (port 587)
            # Railway often blocks 587 even on Hobby plans due to spamhaus rules.
            port_to_use = 465 if self.smtp_port == 587 else self.smtp_port
            with smtplib.SMTP_SSL(self.smtp_host, port_to_use) as server:
                if self.smtp_user and self.smtp_password:
                    server.login(self.smtp_user, self.smtp_password)
                server.send_message(message)
            print(f"SUCCESS: Email sent to {message['To']}")
            return True
        except Exception as e:
            print(f"ERROR: SMTP Error sending email to {message['To']}: {type(e).__name__}: {str(e)}")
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
            cta_link="http://127.0.0.1:5500/login.html"
        )
        
        msg = self._create_message(to_email, "¡Bienvenid@ a FutZone! ⚽", html)
        return self._send(msg)

    def send_password_reset_email(self, to_email: str, token: str) -> bool:
        """Send a password reset email"""
        reset_link = f"http://127.0.0.1:5500/reset-password.html?token={token}"
        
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
        
        msg = self._create_message(to_email, "Recuperación de Contraseña - FutZone ⚽", html)
        return self._send(msg)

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
            cta_link="http://127.0.0.1:5500/admin-tournaments.html"
        )
        
        msg = self._create_message(to_email, f"Nuevo Equipo en {tournament_name} 🏆", html)
        return self._send(msg)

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
            cta_link="http://127.0.0.1:5500/referee-matches.html"
        )
        
        msg = self._create_message(to_email, "Nueva Asignación de Partido", html)
        return self._send(msg)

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
            cta_link="http://127.0.0.1:5500/player-profile.html" if is_accepted else "http://127.0.0.1:5500/teams.html"
        )
        
        msg = self._create_message(to_email, f"Tu solicitud a {team_name} fue {status_text.lower()}", html)
        return self._send(msg)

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
            cta_link="http://127.0.0.1:5500/notifications.html"
        )
        
        msg = self._create_message(to_email, f"Invitación Oficial de {team_name} ⚽", html)
        return self._send(msg)

# Instancia global del servicio de correo
email_service = EmailService()
